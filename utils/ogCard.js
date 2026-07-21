// Generates the branded social-share card (Open Graph image) for a pairing.
//
// Instead of leaking the news agency's raw photo as the share thumbnail, we
// render a 1200×630 card that IS the product: the matched poem excerpt as the
// hero, the headline for context, and the Poemgram mark — over the (dimmed)
// news photo. Every shared link then advertises Poemgram, not the newspaper.
//
// Pipeline: satori (JSX-like tree → SVG, pure JS) → resvg (SVG → PNG). Cards
// never change (pairings are permanent), so each is generated once and served
// from an in-memory cache thereafter.

const fs = require("fs");
const path = require("path");
const axios = require("axios");
const satori = require("satori").default;
const { Resvg } = require("@resvg/resvg-js");

// --- Fonts -----------------------------------------------------------------
// satori needs real font buffers (no system fonts). These are the same two
// families the site uses — Cormorant Garamond (poem serif) and Inter (UI
// sans) — bundled as .woff (satori reads woff; only woff2's brotli is
// unsupported). Loaded once at module load.
const FONT_DIR = path.join(__dirname, "..", "assets", "fonts");
const readFont = (file) => fs.readFileSync(path.join(FONT_DIR, file));

const FONTS = [
  { name: "Cormorant", data: readFont("CormorantGaramond-Italic.woff"), weight: 400, style: "italic" },
  { name: "Cormorant", data: readFont("CormorantGaramond-MediumItalic.woff"), weight: 500, style: "italic" },
  { name: "Inter", data: readFont("Inter-Regular.woff"), weight: 400, style: "normal" },
  { name: "Inter", data: readFont("Inter-Medium.woff"), weight: 500, style: "normal" },
];

// --- Brand palette (kept in sync with the client's index.css) --------------
const COLOR = {
  bg: "#150828",
  bgDeep: "#0f0520",
  cream: "#f5f0e8",
  creamDim: "rgba(245, 240, 232, 0.62)",
  accent: "#d6b6de",
  markP: "#e8792b", // the orange P from logoP.png
};

const WIDTH = 1200;
const HEIGHT = 630;

// --- Text helpers ----------------------------------------------------------
function truncate(text, max) {
  const t = String(text || "").trim();
  if (t.length <= max) return t;
  // Prefer a word boundary so we don't cut mid-word ("could qu…").
  const cut = t.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const head = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut.trimEnd();
  return `${head}…`;
}

// The excerpt shown on the card: the matched slice when we have one, else the
// opening of the poem (mirrors the fallback in share.routes.js's /p/:slug).
// Returns up to `maxLines` cleaned lines, each capped so a runaway line can't
// blow past the card edge.
function excerptLines(pairing, poem, maxLines = 4, maxLineChars = 46) {
  const source =
    pairing.excerpt && pairing.excerpt.text ? pairing.excerpt.text : poem.text || "";
  return source
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, maxLines)
    .map((line) => truncate(line, maxLineChars));
}

// --- News photo → data URI -------------------------------------------------
// Best-effort: the card must still render if the photo is missing, slow, or
// not an image. Returns a `data:` URI or null.
async function fetchPhotoDataUri(imageUrl) {
  if (!imageUrl) return null;
  try {
    const response = await axios.get(imageUrl, {
      responseType: "arraybuffer",
      timeout: 4000,
      maxContentLength: 8 * 1024 * 1024,
    });
    const contentType = response.headers["content-type"] || "";
    if (!contentType.startsWith("image/")) return null;
    const base64 = Buffer.from(response.data).toString("base64");
    return `data:${contentType};base64,${base64}`;
  } catch {
    return null;
  }
}

// --- Card layout (satori element tree) -------------------------------------
function buildCard({ photoUri, headline, lines, poemTitle, poetName }) {
  // Root: the photo (or a flat brand fill) as the background layer.
  const rootStyle = {
    display: "flex",
    width: `${WIDTH}px`,
    height: `${HEIGHT}px`,
    position: "relative",
    backgroundColor: COLOR.bg,
  };
  if (photoUri) {
    rootStyle.backgroundImage = `url(${photoUri})`;
    rootStyle.backgroundSize = "1200px 630px";
  }

  // A purple wash over the photo so cream text is always legible, whatever
  // the photo. Stronger at the bottom where the poem sits.
  const overlay = {
    type: "div",
    props: {
      style: {
        position: "absolute",
        top: 0,
        left: 0,
        width: `${WIDTH}px`,
        height: `${HEIGHT}px`,
        backgroundImage: photoUri
          ? "linear-gradient(160deg, rgba(21,8,40,0.72) 0%, rgba(21,8,40,0.86) 55%, rgba(15,5,32,0.96) 100%)"
          : "linear-gradient(160deg, #1c0a34 0%, #150828 60%, #0f0520 100%)",
      },
    },
  };

  const headlineNode = {
    type: "div",
    props: {
      style: {
        fontFamily: "Inter",
        fontSize: 26,
        fontWeight: 400,
        color: COLOR.creamDim,
        lineHeight: 1.3,
      },
      children: truncate(headline, 96),
    },
  };

  const poemNode = {
    type: "div",
    props: {
      style: { display: "flex", flexDirection: "column" },
      children: lines.map((line) => ({
        type: "div",
        props: {
          style: {
            fontFamily: "Cormorant",
            fontStyle: "italic",
            fontWeight: 500,
            fontSize: 58,
            color: COLOR.cream,
            lineHeight: 1.28,
          },
          children: line,
        },
      })),
    },
  };

  const attributionNode = {
    type: "div",
    props: {
      style: {
        fontFamily: "Cormorant",
        fontStyle: "italic",
        fontSize: 30,
        color: COLOR.accent,
        marginTop: 18,
      },
      children: poetName
        ? `— “${truncate(poemTitle, 48)}”, ${poetName}`
        : `— “${truncate(poemTitle, 48)}”`,
    },
  };

  // Brand mark: orange "P" + cream "oemgram", mirroring the navbar wordmark.
  const brandNode = {
    type: "div",
    props: {
      style: { display: "flex", flexDirection: "row", alignItems: "baseline" },
      children: [
        {
          type: "div",
          props: {
            style: {
              fontFamily: "Cormorant",
              fontStyle: "italic",
              fontWeight: 500,
              fontSize: 34,
              color: COLOR.markP,
            },
            children: "P",
          },
        },
        {
          type: "div",
          props: {
            style: {
              fontFamily: "Cormorant",
              fontStyle: "italic",
              fontWeight: 500,
              fontSize: 34,
              color: COLOR.cream,
            },
            children: "oemgram",
          },
        },
      ],
    },
  };

  const footerNode = {
    type: "div",
    props: {
      style: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      },
      children: [
        brandNode,
        {
          type: "div",
          props: {
            style: {
              fontFamily: "Inter",
              fontSize: 20,
              color: COLOR.creamDim,
              letterSpacing: "0.08em",
            },
            children: "news, met by the right poem",
          },
        },
      ],
    },
  };

  const content = {
    type: "div",
    props: {
      style: {
        position: "absolute",
        top: 0,
        left: 0,
        width: `${WIDTH}px`,
        height: `${HEIGHT}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "62px 70px",
      },
      children: [
        headlineNode,
        { type: "div", props: { style: { display: "flex", flexDirection: "column" }, children: [poemNode, attributionNode] } },
        footerNode,
      ],
    },
  };

  return {
    type: "div",
    props: { style: rootStyle, children: [overlay, content] },
  };
}

// --- In-memory cache -------------------------------------------------------
// Pairings are permanent, so a card never changes: generate once, then serve
// the buffer forever. Capped so memory can't grow unbounded — oldest evicted.
const cache = new Map();
const CACHE_MAX = 200;

function cacheGet(slug) {
  return cache.get(slug) || null;
}
function cacheSet(slug, buffer) {
  if (cache.size >= CACHE_MAX) {
    cache.delete(cache.keys().next().value);
  }
  cache.set(slug, buffer);
}

// --- Public API ------------------------------------------------------------
// Renders (or returns cached) the branded PNG card for a pairing. `pairing`
// must have its `poem` populated (with `poet`).
async function renderOgCard(pairing) {
  const cached = cacheGet(pairing.slug);
  if (cached) return cached;

  const poem = pairing.poem || {};
  const poet = poem.poet || {};
  const poetName = `${poet.firstName || ""} ${poet.lastName || ""}`.trim();

  const photoUri = await fetchPhotoDataUri(pairing.imageUrl);

  const tree = buildCard({
    photoUri,
    headline: pairing.title || "",
    lines: excerptLines(pairing, poem),
    poemTitle: poem.title || "",
    poetName,
  });

  const svg = await satori(tree, { width: WIDTH, height: HEIGHT, fonts: FONTS });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: WIDTH } })
    .render()
    .asPng();

  cacheSet(pairing.slug, png);
  return png;
}

module.exports = { renderOgCard };
