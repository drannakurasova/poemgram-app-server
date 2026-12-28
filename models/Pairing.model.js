const { Schema, model, default: mongoose } = require("mongoose");

// A persisted snapshot of one news article matched to one poem. Created
// (upserted) whenever the matching pipeline finds a good pairing — see
// utils/poemMatching.js — so that each pairing has a stable, shareable
// permalink (/pairing/:slug on the client, /p/:slug for OG previews).
//
// These are intentionally NEVER expired: a link someone shared should keep
// working forever. Dedupe is on `articleId`, so re-fetching the same article
// from NewsData.io updates the existing record instead of duplicating it.
const pairingSchema = new Schema(
  {
    // Stable id for the source article (NewsData.io `article_id`, falling
    // back to `link`). Unique so the upsert in poemMatching.js dedupes.
    articleId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    // Human/SEO-friendly URL segment, e.g. "london-by-william-blake-a1b2c3".
    // Deterministic from the poem + articleId so it's stable across re-runs.
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    // Snapshot of the article fields we render / build previews from.
    // `section` (e.g. "sport", "culture") feeds matchExplain's section-aware
    // phrasing when generating whyMatch lines for reroll alternates; absent
    // on pairings created before it was captured.
    title: String,
    description: String,
    content: String,
    link: String,
    imageUrl: String,
    source: String,
    section: String,
    pubDate: String,

    // The matched poem (kept as a ref — poems are permanent, so the text we
    // show stays correct) plus the score at the time of matching.
    poem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Poem",
    },
    // How strongly this poem matched the article at match time — the cosine
    // of its best-matching excerpt, not of the whole poem. Note this is a
    // poem-level figure: the `excerpt` below may be a different, slightly
    // lower-scoring slice chosen for being more foregrounded (see
    // rankPoemsByExcerpt in utils/poemMatching.js).
    matchScore: Number,

    // How well the poem's notes fit the story (see closenessOf in
    // utils/poemNotes.js). Absent on pairings made before poems had notes.
    closeness: Number,

    // Snapshot of the specific excerpt that won the match (not just a line
    // range into the live poem) — kept immutable so a shared permalink can't
    // shift if the poem's text is ever hand-edited later. Absent on pairings
    // created before excerpt-level matching existed; callers should fall
    // back to the full poem text in that case.
    excerpt: {
      text: String,
      startLine: Number,
      endLine: Number,
    },

    // Short, human-readable "why this match" line — see utils/matchExplain.js.
    // Generated once at match time (no LLM call), so it's free and stable.
    whyMatch: String,

    // Lightweight 👍/👎 reader feedback. Counters only — no auth, no per-user
    // tracking server-side (the client uses localStorage to stop a single
    // browser from voting twice, which is a UX nicety, not a security control).
    feedback: {
      up: { type: Number, default: 0 },
      down: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  }
);

const Pairing = model("Pairing", pairingSchema);
module.exports = Pairing;
