const path    = require("path");
const Pairing = require("../models/Pairing.model");
const Poem    = require("../models/Poem.model");
const Poet    = require("../models/Poet.model");
const { renderOgCard } = require("../utils/ogCard");

const router = require("express").Router();

const CLIENT_URL = process.env.ORIGIN || "http://localhost:5173";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function poemExcerpt(poem, maxLength = 160) {
  const text = (poem && poem.text ? poem.text : "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" ");
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

// GET /sitemap.xml — dynamically generated sitemap so search engines can
// discover every pairing, poem, and poet page without crawling the SPA.
router.get("/sitemap.xml", async (req, res, next) => {
  try {
    const [pairings, poems, poets] = await Promise.all([
      Pairing.find({}, "slug updatedAt").lean(),
      Poem.find({}, "_id updatedAt").lean(),
      Poet.find({}, "_id updatedAt").lean(),
    ]);

    const isoDate = (d) =>
      (d ? new Date(d) : new Date()).toISOString().split("T")[0];

    const staticUrls = [
      `<url><loc>${CLIENT_URL}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      `<url><loc>${CLIENT_URL}/news-in-poems</loc><changefreq>daily</changefreq><priority>0.9</priority></url>`,
      `<url><loc>${CLIENT_URL}/today</loc><changefreq>daily</changefreq><priority>0.9</priority></url>`,
      `<url><loc>${CLIENT_URL}/about</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>`,
      `<url><loc>${CLIENT_URL}/poet/all-poets</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`,
      `<url><loc>${CLIENT_URL}/poem/all-poems</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`,
    ];

    const pairingUrls = pairings.map(
      (p) =>
        `<url><loc>${CLIENT_URL}/pairing/${escapeHtml(p.slug)}</loc><lastmod>${isoDate(p.updatedAt)}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`
    );

    const poemUrls = poems.map(
      (p) =>
        `<url><loc>${CLIENT_URL}/poem/${p._id}/details</loc><lastmod>${isoDate(p.updatedAt)}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`
    );

    const poetUrls = poets.map(
      (p) =>
        `<url><loc>${CLIENT_URL}/poet/${p._id}/details</loc><lastmod>${isoDate(p.updatedAt)}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`
    );

    const allUrls = [...staticUrls, ...pairingUrls, ...poemUrls, ...poetUrls].join("\n");

    res.set("Content-Type", "application/xml; charset=utf-8");
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      allUrls +
      `\n</urlset>`
    );
  } catch (error) {
    next(error);
  }
});

// GET /og/:slug.png — the branded Open Graph share card for a pairing (poem
// excerpt + headline + Poemgram mark over the dimmed news photo). Referenced
// by the og:image / twitter:image tags on /p/:slug. Generated on demand and
// cached in memory (pairings are permanent, so a card never changes); a
// missing pairing or a render failure falls back to the static default image
// so a crawler never gets a broken thumbnail.
router.get("/og/:slug.png", async (req, res, next) => {
  const sendDefault = () =>
    res.sendFile(path.join(__dirname, "..", "public", "og-default.png"));

  try {
    const pairing = await Pairing.findOne({ slug: req.params.slug }).populate({
      path: "poem",
      populate: { path: "poet", select: "firstName lastName" },
    });

    if (pairing === null) {
      return sendDefault();
    }

    const png = await renderOgCard(pairing);
    res.set("Content-Type", "image/png");
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.send(png);
  } catch (error) {
    console.error("Could not render OG card:", error.message);
    // Never 500 a social crawler — hand back the default image instead.
    if (!res.headersSent) return sendDefault();
    next(error);
  }
});

// GET /p/:slug — server-rendered social-preview page for a single pairing.
// Crawlers (which don't run JS) read the Open Graph tags AND the body content
// here. Real browsers are redirected straight to the SPA's /pairing/:slug.
router.get("/p/:slug", async (req, res, next) => {
  try {
    const pairing = await Pairing.findOne({ slug: req.params.slug }).populate({
      path: "poem",
      populate: { path: "poet", select: "firstName lastName" },
    });

    const selfBase = `${req.protocol}://${req.get("host")}`;

    if (pairing === null) {
      return res.status(404).send(
        `<!doctype html><html><head><meta charset="utf-8"><title>Pairing not found</title></head>` +
          `<body style="font-family:sans-serif;text-align:center;padding:3rem">` +
          `<h1>This pairing doesn't exist (anymore)</h1>` +
          `<p><a href="${escapeHtml(CLIENT_URL)}/news-in-poems">See the latest news in poems →</a></p>` +
          `</body></html>`
      );
    }

    const poem   = pairing.poem  || {};
    const poet   = poem.poet     || {};
    const poetName = `${poet.firstName || ""} ${poet.lastName || ""}`.trim();

    // Pairings created before excerpt-level matching existed have no
    // `excerpt` — fall back to the whole poem in that case.
    const hasExcerpt = Boolean(pairing.excerpt && pairing.excerpt.text);
    const displayText = hasExcerpt ? pairing.excerpt.text : poem.text || "";

    const clientUrl    = `${CLIENT_URL}/pairing/${pairing.slug}`;
    // Branded share card (poem excerpt over the dimmed news photo), not the
    // raw news agency image — every shared link then advertises Poemgram.
    const ogImage      = `${selfBase}/og/${pairing.slug}.png`;
    const ogTitle      = pairing.title    || "News in poems";
    const ogDescription = poetName
      ? `Paired with "${poem.title}" by ${poetName} — ${poemExcerpt({ text: displayText })}`
      : poemExcerpt({ text: displayText });

    // Build a readable poem body for crawlers (line breaks → <br>) — the
    // matched excerpt when we have one, so this pre-redirect page shows the
    // same slice a real visitor lands on, not the whole poem.
    const poemHtml = escapeHtml(displayText)
      .split("\n")
      .map((line) => line.trim() ? `<span>${line}</span>` : "")
      .join("<br />");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(ogTitle)} · Poemgram</title>
  <meta name="description" content="${escapeHtml(ogDescription)}" />

  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Poemgram" />
  <meta property="og:title" content="${escapeHtml(ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDescription)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:url" content="${escapeHtml(clientUrl)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDescription)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />

  <link rel="canonical" href="${escapeHtml(clientUrl)}" />

  <script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsArticle",
        "headline": ogTitle,
        "description": pairing.description || ogDescription,
        "image": ogImage,
        "datePublished": pairing.pubDate || undefined,
        "url": clientUrl,
        "publisher": {
          "@type": "Organization",
          "name": "Poemgram",
          "url": CLIENT_URL,
        },
      },
      {
        "@type": "CreativeWork",
        "name": poem.title || "",
        "text": hasExcerpt ? displayText : poemExcerpt(poem, 300),
        ...(poetName && {
          "author": {
            "@type": "Person",
            "name": poetName,
          },
        }),
      },
    ],
  }).replace(/<\//g, "<\\/")}</script>

  <!-- Humans: go straight to the app. Crawlers already have the meta above. -->
  <meta http-equiv="refresh" content="0; url=${escapeHtml(clientUrl)}" />
  <script>window.location.replace(${JSON.stringify(clientUrl)});</script>

  <style>
    body { font-family: Georgia, serif; max-width: 680px; margin: 3rem auto; padding: 0 1.5rem; color: #2d1447; background: #f8f4ed; }
    h1 { font-size: 1.4rem; line-height: 1.45; margin-bottom: 0.5rem; }
    .source { font-size: 0.75rem; color: #888; margin-bottom: 1.5rem; }
    .why { font-style: italic; border-left: 3px solid #6b3fa0; padding-left: 0.9rem; margin: 1.5rem 0; color: #4a2280; }
    .poem-section { background: #150828; color: #f5f0e8; padding: 1.5rem 2rem; border-radius: 8px; margin-top: 1.5rem; }
    .poem-label { font-size: 0.65rem; letter-spacing: 0.15em; text-transform: uppercase; color: #d6b6de; display: block; margin-bottom: 0.5rem; }
    .poem-title { font-size: 1.4rem; font-style: italic; display: block; margin-bottom: 0.2rem; }
    .poem-author { font-size: 0.82rem; color: rgba(245,240,232,0.55); display: block; margin-bottom: 1.2rem; }
    .poem-body { line-height: 2; white-space: pre-line; }
    a { color: #6b3fa0; }
  </style>
</head>
<body>
  <!-- Full content below is indexed by search crawlers. -->

  <h1>${escapeHtml(ogTitle)}</h1>
  ${pairing.source ? `<p class="source">${escapeHtml(pairing.source)}</p>` : ""}
  ${pairing.description ? `<p>${escapeHtml(pairing.description)}</p>` : ""}
  ${pairing.content    ? `<p>${escapeHtml(pairing.content)}</p>`    : ""}
  ${pairing.link       ? `<p><a href="${escapeHtml(pairing.link)}" rel="noopener">Read original article →</a></p>` : ""}

  ${pairing.whyMatch
    ? `<blockquote class="why">${escapeHtml(pairing.whyMatch)}</blockquote>`
    : ""}

  <div class="poem-section">
    <span class="poem-label">${hasExcerpt ? "✦ from" : "✦ suggested poem"}</span>
    <span class="poem-title">"${escapeHtml(poem.title || "")}"</span>
    ${poetName ? `<span class="poem-author">by ${escapeHtml(poetName)}</span>` : ""}
    <div class="poem-body">${poemHtml}</div>
    ${hasExcerpt && poem._id
      ? `<p style="margin-top:1rem"><a href="${escapeHtml(CLIENT_URL)}/poem/${poem._id}/details">Read the full poem →</a></p>`
      : ""}
  </div>

  <p style="margin-top:2rem"><a href="${escapeHtml(clientUrl)}">Continue to Poemgram →</a></p>
</body>
</html>`;

    res.set("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
