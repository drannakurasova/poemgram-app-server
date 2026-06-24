const Pairing = require("../models/Pairing.model");

const router = require("express").Router();

// The client (SPA) app where humans should actually land.
const CLIENT_URL = process.env.ORIGIN || "http://localhost:5173";

// Escape text before interpolating into HTML / attributes, so an article
// headline containing quotes or < > can't break the markup.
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

// GET /p/:slug — a tiny HTML page whose whole job is the social-preview meta.
// Crawlers (which don't run JS) read the Open Graph tags here; real browsers
// are redirected straight to the SPA's /pairing/:slug page.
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

    const poem = pairing.poem || {};
    const poet = poem.poet || {};
    const poetName = `${poet.firstName || ""} ${poet.lastName || ""}`.trim();

    const clientUrl = `${CLIENT_URL}/pairing/${pairing.slug}`;
    const ogImage = pairing.imageUrl || `${selfBase}/og-default.png`;
    const ogTitle = pairing.title || "News in poems";
    const ogDescription = poetName
      ? `Paired with “${poem.title}” by ${poetName} — ${poemExcerpt(poem)}`
      : poemExcerpt(poem);

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(ogTitle)} · Poemgram</title>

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

  <!-- Humans: go straight to the app. Crawlers already have the meta above. -->
  <meta http-equiv="refresh" content="0; url=${escapeHtml(clientUrl)}" />
  <script>window.location.replace(${JSON.stringify(clientUrl)});</script>
</head>
<body style="font-family:sans-serif;text-align:center;padding:3rem">
  <p>Taking you to this pairing…</p>
  <p><a href="${escapeHtml(clientUrl)}">Continue to Poemgram →</a></p>
</body>
</html>`;

    res.set("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
