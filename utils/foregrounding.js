// Scores how *foregrounded* a poem excerpt is — the Russian Formalist idea of
// ostranenie / "making strange" (Shklovsky), operationalised the way empirical
// stylistics does it (Miall & Kuiken): foregrounding is deviation from the
// linguistic norm plus parallelism (patterned repetition).
//
// This does NOT decide which poem matches an article — embeddings do that.
// It decides which SLICE of a matched poem the reader is shown. Cosine
// similarity alone systematically picks a poem's most literal, most
// topic-restating stanza, because that's the one whose vocabulary overlaps the
// news article most; that stanza is usually the flattest thing in the poem.
// Among excerpts that match an article about equally well, this picks the one
// that actually reads like poetry.
//
// Three components, each scale-free in [0, 1] so a stored score never goes
// stale as the corpus grows (no corpus-wide z-scoring, which would have to be
// recomputed for every poem each time a new poem is added):
//
//   rarity        — mean inverse document frequency of content words, i.e.
//                   how unusual this excerpt's vocabulary is for this corpus
//   parallelism   — anaphora (lines opening on the same word) + repeated
//                   bigrams; the most distinctively poetic of the three
//   selfDeviation — where this excerpt's rarity sits within its OWN poem's
//                   range, so "strange for this poem" counts even when the
//                   whole poem is plain
//
// Corpus statistics come from data/wordStats.json (see scripts/buildWordStats.js).
// If that file is absent, rarity and selfDeviation fall back to neutral and
// parallelism carries the score on its own — degraded, never broken.

const path = require("path");

// Weights for the final blend. Parallelism and rarity are the two constructs
// foregrounding theory actually names; selfDeviation is weighted only slightly
// lower because picking between stanzas of one poem is precisely this module's
// job, and it's the only component that compares like with like.
const WEIGHT_RARITY = 0.35;
const WEIGHT_PARALLELISM = 0.35;
const WEIGHT_SELF_DEVIATION = 0.3;

// A token must be at least this long, and not a stopword, to count toward
// rarity — otherwise "the"/"and" dominate and every excerpt scores the same.
const MIN_CONTENT_LENGTH = 3;

// Deliberately compact: function words and the handful of near-universal
// verbs/pronouns. Poetic archaisms ("thee", "thou", "o'er") are intentionally
// ABSENT — they're exactly the kind of marked, deviant vocabulary that should
// register as foregrounded rather than be filtered out as noise.
const STOPWORDS = new Set([
  "the", "and", "but", "for", "nor", "yet", "so", "or",
  "a", "an", "of", "to", "in", "on", "at", "by", "from", "with", "into",
  "onto", "upon", "over", "under", "out", "off", "up", "down", "as", "than",
  "that", "this", "these", "those", "there", "here", "then", "when", "where",
  "while", "which", "who", "whom", "whose", "what", "how", "why",
  "is", "are", "was", "were", "be", "been", "being", "am",
  "have", "has", "had", "having", "do", "does", "did", "doing",
  "will", "would", "shall", "should", "can", "could", "may", "might", "must",
  "not", "no", "all", "any", "some", "such", "own", "same", "too", "very",
  "his", "her", "its", "their", "our", "your", "my", "him", "she", "they",
  "them", "we", "you", "it", "he", "i", "me", "us",
  "if", "because", "though", "although", "until", "before", "after",
  "one", "two", "more", "most", "other", "another", "each", "every",
]);

// Keeps intra-word apostrophes so poetic elisions survive as single tokens
// ("o'er", "'tis", "ne'er") — they're marked vocabulary and should count.
function tokenize(text) {
  return String(text || "").toLowerCase().match(/[a-z][a-z']*/g) || [];
}

function contentTokens(text) {
  return tokenize(text).filter(
    (word) => word.length >= MIN_CONTENT_LENGTH && !STOPWORDS.has(word)
  );
}

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

// --- Corpus statistics -----------------------------------------------------
// Lazily loaded once per process. `false` means "checked, absent" so a missing
// file doesn't retry (and re-warn) on every poem.
let cachedStats = null;

function loadWordStats() {
  if (cachedStats !== null) return cachedStats || null;
  try {
    cachedStats = require(path.join(__dirname, "..", "data", "wordStats.json"));
  } catch (error) {
    cachedStats = false;
    console.warn(
      "foregrounding: data/wordStats.json missing — rarity disabled. " +
        "Run `node scripts/buildWordStats.js` to enable it."
    );
  }
  return cachedStats || null;
}

// --- Components ------------------------------------------------------------

// Mean IDF of the excerpt's content words, normalised against the maximum IDF
// the corpus can produce, so the result stays in [0, 1] regardless of corpus
// size. Returns a neutral 0.5 when corpus stats are unavailable.
function rarityScore(text, wordStats) {
  if (!wordStats) return 0.5;

  const tokens = contentTokens(text);
  if (tokens.length === 0) return 0;

  const { documentCount, documentFrequency } = wordStats;
  // A word in no document at all scores log(N+1); dividing by that maps the
  // mean into [0, 1].
  const maxIdf = Math.log(documentCount + 1);
  if (maxIdf <= 0) return 0.5;

  let total = 0;
  for (const token of tokens) {
    const df = documentFrequency[token] || 0;
    total += Math.log((documentCount + 1) / (df + 1));
  }
  return clamp01(total / tokens.length / maxIdf);
}

// Patterned repetition — the other half of foregrounding. Anaphora (successive
// lines opening on the same word) is the strongest signal and is weighted
// accordingly; repeated bigrams catch refrains and incantatory phrasing.
function parallelismScore(text) {
  const lines = String(text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return 0;

  const openings = new Map();
  for (const line of lines) {
    const first = tokenize(line)[0];
    if (first) openings.set(first, (openings.get(first) || 0) + 1);
  }
  let linesInAnaphora = 0;
  for (const count of openings.values()) {
    if (count > 1) linesInAnaphora += count;
  }
  const anaphora = linesInAnaphora / lines.length;

  const tokens = tokenize(text);
  const bigrams = new Map();
  for (let i = 0; i + 1 < tokens.length; i++) {
    const bigram = `${tokens[i]} ${tokens[i + 1]}`;
    bigrams.set(bigram, (bigrams.get(bigram) || 0) + 1);
  }
  let excessBigrams = 0;
  for (const count of bigrams.values()) {
    if (count > 1) excessBigrams += count - 1;
  }
  const repetition = bigrams.size > 0 ? excessBigrams / bigrams.size : 0;

  return clamp01(0.6 * anaphora + 0.4 * repetition);
}

// --- Public API ------------------------------------------------------------

// Annotates a poem's excerpts with a `foregrounding` score in [0, 1].
// Takes the whole set at once because selfDeviation is only meaningful
// relative to the poem's own spread — an excerpt can't be scored in isolation.
// Returns new objects; does not mutate the input.
function annotateForegrounding(excerpts, wordStats = loadWordStats()) {
  if (!Array.isArray(excerpts) || excerpts.length === 0) return [];

  const rarities = excerpts.map((excerpt) => rarityScore(excerpt.text, wordStats));
  const total = rarities.reduce((sum, value) => sum + value, 0);
  const mean = total / rarities.length;
  const spread = Math.max(...rarities) - Math.min(...rarities);

  return excerpts.map((excerpt, index) => {
    const rarity = rarities[index];
    const parallelism = parallelismScore(excerpt.text);
    // Mapped so 0.5 is "average for this poem", 1 is its strangest stanza.
    // A poem whose stanzas are uniformly rare (spread 0) gets a flat 0.5 —
    // no stanza stands out, so this component shouldn't break the tie.
    const selfDeviation =
      spread > 0 ? clamp01((rarity - mean) / spread + 0.5) : 0.5;

    const foregrounding =
      WEIGHT_RARITY * rarity +
      WEIGHT_PARALLELISM * parallelism +
      WEIGHT_SELF_DEVIATION * selfDeviation;

    return { ...excerpt, foregrounding: Number(foregrounding.toFixed(4)) };
  });
}

module.exports = {
  annotateForegrounding,
  loadWordStats,
  // Exported for scripts/buildWordStats.js so corpus statistics are built with
  // exactly the tokenisation that reads them back, and for testing.
  tokenize,
  contentTokens,
  rarityScore,
  parallelismScore,
};
