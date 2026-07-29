// Hard exclusions — pairings that must never be shown, whatever they score.
//
// Everything else in the matcher is a preference: cosine finds the
// neighbourhood, pairingInterest reorders it, and a strong enough signal can
// overcome a weak one. This file is different. These are category errors, not
// weak matches, and no amount of semantic similarity redeems them.
//
// THE RULE: a poem about sex or undressing must never be paired with an article
// about clothes or fashion.
//
// Why a gate rather than a penalty: the two texts collide on EXACTLY the
// vocabulary that makes them look similar. Lorca's "The Unfaithful Housewife" is
// full of petticoats and skirts being removed; a fashion story is full of
// petticoats and skirts. Cosine sees strong agreement — it is right about the
// words and wrong about everything else. A ranking penalty can be outvoted by
// that similarity. A gate cannot.
//
// Deliberately NOT stored as an excerpt feature like foregrounding or stance.
// Those are expensive per-excerpt computations that earn their place in the DB;
// this is a keyword scan over text already in memory. Keeping it live means the
// lexicon can be corrected without a migration, which for a safety rule that
// will keep being tuned against real judgements is worth more than the
// microseconds.

const { stem, tokenize } = require("./textTokens");

// --- Poem side --------------------------------------------------------------
//
// Applied to the WHOLE POEM, not the matched excerpt. A clean stanza of a poem
// about sex is still one click from the rest of it — the feed links through to
// the full text — so an excerpt-level test would leak exactly what this
// prevents.
//
// The list deliberately includes words that are individually innocent (breast,
// flesh, kiss, bare), because the signal is DENSITY, not presence. A first
// attempt used only "unambiguous" words at a threshold of one and was badly
// wrong in both directions: it flagged Blake's "London" on the single word
// "harlot" (a poem about urban misery), Owen's "Disabled" on "thigh" (a war
// wound) and Angelou's "Still I Rise" on "thighs", while MISSING the actual
// target, which happens to use only one word from that stricter list.
//
// Measured over the 135-poem corpus, marker counts separate cleanly:
//     5  The Unfaithful Housewife  [breasts, petticoat, skin, hips, kisses]
//     3  Ode On A Grecian Urn      [bare, lover, kiss]
//     2  everything else
// so the threshold sits above the Keats false positive and below the target.
const SEXUAL_MARKERS = [
  "naked", "nakedness", "nude", "nudity", "undress", "unclothed", "disrobe",
  "unbutton", "loins", "thigh", "thighs", "groin", "nipple", "carnal", "lewd",
  "wanton", "ravish", "seduce", "seduction", "fondle", "concubine", "harlot",
  "whore", "brothel", "lust", "lustful", "petticoat", "corset", "bodice",
  "chemise", "garter", "brassiere", "negligee", "breast", "breasts", "bosom",
  "flesh", "bare", "kiss", "kissed", "lips", "embrace", "lover", "desire",
  "caress", "waist", "hips", "skin",
];

// --- Article side -----------------------------------------------------------
//
// Note what is ABSENT: every word in the "dress" and "fashion" families. Both
// are poisoned by the stemmer, and the damage is not subtle —
//
//   stem("dressing") -> "dress"     so "the dressing room" flags every
//                                   football and cricket report
//   stem("dressed")  -> "dress"     so "dressed as", "well-dressed"
//   stem("fashioned")-> "fashion"   so "old-fashioned", "fashioned from"
//
// With those included, the gate blocked three real pairings and every one was a
// false positive: Byron's "Darkness" on a T20 cricket final and on a rugby
// international, and Owen's "Disabled" on a Guinness World Record story. The
// remaining words have no common metaphorical or idiomatic use.
const CLOTHING_MARKERS = [
  "catwalk", "couture", "lingerie", "menswear", "womenswear", "millinery",
  "hemline", "wardrobe", "blouse", "skirt", "garment", "garments", "vogue",
  "runway",
];

// Section metadata is reliable when present, and needs no threshold.
const CLOTHING_SECTIONS = new Set(["fashion"]);

// Four distinct markers for a poem — density, per the measurement above. Two for
// an article, because single hits are dominated by idiom: "skirting the issue",
// an airport "runway", the Pope's "garments".
const SEXUAL_MIN = 4;
const CLOTHING_MIN = 2;

function countDistinct(text, markerStems) {
  const seen = new Set();
  for (const raw of tokenize(text)) {
    const s = stem(raw);
    if (markerStems.has(s)) seen.add(s);
  }
  return seen.size;
}

const SEXUAL_STEMS = new Set(SEXUAL_MARKERS.map(stem));
const CLOTHING_STEMS = new Set(CLOTHING_MARKERS.map(stem));

// Does this poem treat sex or undressing as its material?
function isSexualPoem(poemText) {
  return countDistinct(poemText, SEXUAL_STEMS) >= SEXUAL_MIN;
}

// Is this article about clothes as a subject?
function isClothingArticle(articleText, section) {
  if (CLOTHING_SECTIONS.has(section)) return true;
  return countDistinct(articleText, CLOTHING_STEMS) >= CLOTHING_MIN;
}

// The gate. Returns a reason string when the pairing must not be shown, else
// null. A string rather than a boolean so exclusions stay explicable — a poem
// that silently vanishes from the feed is very hard to debug, and this is
// exactly the kind of rule that will have to justify itself later.
function excludedReason(poemText, articleText, section) {
  if (isSexualPoem(poemText) && isClothingArticle(articleText, section)) {
    return "sexual/undressing poem on a clothing or fashion article";
  }
  return null;
}

// Drops excluded candidates from a ranked list. Takes the article once and each
// candidate's poem text via `poemTextOf`, so the live feed and the "show me
// another poem" reroll share one implementation instead of each carrying its own.
function filterExcluded(candidates, articleText, section, poemTextOf) {
  return candidates.filter(
    (cand) => !excludedReason(poemTextOf(cand), articleText, section)
  );
}

module.exports = {
  excludedReason,
  filterExcluded,
  isSexualPoem,
  isClothingArticle,
  SEXUAL_MARKERS,
  CLOTHING_MARKERS,
  SEXUAL_MIN,
  CLOTHING_MIN,
};
