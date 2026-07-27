// Measures the emotional *stance* of a text — not what it is about, but how it
// feels about it — on the three dimensions affective psychology has used since
// Osgood: valence (pleasant <-> unpleasant), arousal (calm <-> excited), and
// dominance (controlled <-> in control).
//
// This exists because topic similarity is stance-blind. An embedding puts
// Owen's "Dulce et Decorum Est" and Tennyson's "Charge of the Light Brigade"
// in nearly the same place — both are about soldiers dying in a war — while
// their stances are opposite: one is disgusted, the other exalted. Pair the
// wrong one with a casualty report and the result reads as celebrating it.
// Cosine similarity cannot see that difference; these numbers can.
//
// What consumes this (later phases, not yet built): a valence clash is a
// *bonus* inside the irony lane — a light story winked at by a grave poem is
// the best thing this app does — and a *penalty* everywhere else.
//
// Ratings come from data/vadNorms.json (see scripts/buildStanceLexicon.js).
// If that file is absent, every stance is null and callers fall back to
// stance-blind behaviour — degraded, never broken, matching how
// utils/foregrounding.js treats a missing data/wordStats.json.

const path = require("path");
const { contentTokens } = require("./foregrounding");

// The published norms are 1-9 with 5 as neutral, and we keep that native
// scale rather than normalising: 2.23 for "war" is directly checkable against
// the source table, and every paper using these norms reports in these units.
const SCALE_NEUTRAL = 5;

// Tokenisation and the function-word filter are BORROWED from foregrounding
// rather than reimplemented, so the two per-excerpt features always see the
// same words. Deliberate, with one measured consequence: of the ~89 function
// words that survive a length>=3 filter, only 10 carry VAD ratings, but those
// 10 are modals and quantifiers ("will", "can", "must", "one") whose mean
// valence is 5.82 — mildly positive, not neutral. They are also far denser in
// news prose than in verse, so counting them would tilt every article
// positive relative to every poem and manufacture exactly the article/poem
// valence gap the clash rule is meant to detect. Hence: content words only.
//
// Coupling note: editing foregrounding's STOPWORDS changes stance scores too.
// Both are gated by the same FEATURES_VERSION, so a bump recomputes both.

// --- Lexicon ---------------------------------------------------------------
// Lazily loaded once per process. `false` means "checked, absent", so a
// missing file doesn't retry and re-warn on every excerpt.
let cachedNorms = null;

function loadNorms() {
  if (cachedNorms !== null) return cachedNorms || null;
  try {
    cachedNorms = require(path.join(__dirname, "..", "data", "vadNorms.json")).norms;
  } catch (error) {
    cachedNorms = false;
    console.warn(
      "stance: data/vadNorms.json missing — stance scoring disabled. " +
        "Run `node scripts/buildStanceLexicon.js` to enable it."
    );
  }
  return cachedNorms || null;
}

// --- Morphology ------------------------------------------------------------
//
// The norms are keyed by LEMMA, but poems are full of inflected forms. The
// light stem() in matchExplain.js is the wrong tool here: it maps "loved" to
// "lov", which is not a word and therefore not a key in any lemma table — it
// would silently drop the hit rather than find it. So instead of stemming the
// token down to a fragment, we generate plausible base forms and take the
// first one the lexicon actually knows.
//
// Exact match is always tried first, so a real lexicon entry can never be
// displaced by a speculative reconstruction ("mother" resolves as itself, not
// as "moth"). Only genuine misses reach the fallbacks.

const VOWELS = new Set(["a", "e", "i", "o", "u"]);

// "stopp", "runn" — a doubled final consonant left behind after stripping an
// -ed/-ing suffix, signalling the base form dropped one of them.
function hasDoubledConsonant(word) {
  const n = word.length;
  if (n < 2) return false;
  const last = word[n - 1];
  return last === word[n - 2] && !VOWELS.has(last);
}

// Strips possessives and elision apostrophes, which foregrounding's tokeniser
// preserves ("winter's") but the lexicon never uses.
function normalizeToken(word) {
  return word.replace(/'s$/, "").replace(/'/g, "");
}

function* lemmaCandidates(word) {
  yield word;

  // plurals and third-person singular
  if (word.endsWith("ies") && word.length > 4) yield `${word.slice(0, -3)}y`;
  if (/(?:ses|xes|zes|ches|shes)$/.test(word)) yield word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss")) yield word.slice(0, -1);

  // past tense / past participle
  if (word.endsWith("ied") && word.length > 4) yield `${word.slice(0, -3)}y`;
  if (word.endsWith("ed") && word.length > 3) {
    yield word.slice(0, -1); // loved -> love
    const base = word.slice(0, -2);
    yield base; // walked -> walk
    if (hasDoubledConsonant(base)) yield base.slice(0, -1); // stopped -> stop
  }

  // progressive
  if (word.endsWith("ing") && word.length > 4) {
    const base = word.slice(0, -3);
    yield base; // walking -> walk
    yield `${base}e`; // loving -> love
    if (hasDoubledConsonant(base)) yield base.slice(0, -1); // running -> run
  }

  // adverbs
  if (word.endsWith("ily") && word.length > 4) yield `${word.slice(0, -3)}y`;
  if (word.endsWith("ly") && word.length > 4) yield word.slice(0, -2);

  // comparatives and superlatives
  if (word.endsWith("est") && word.length > 4) {
    yield word.slice(0, -3);
    yield word.slice(0, -2);
  }
  if (word.endsWith("er") && word.length > 4) {
    yield word.slice(0, -2);
    yield word.slice(0, -1);
  }
}

function lookup(word, norms) {
  for (const candidate of lemmaCandidates(word)) {
    const rating = norms[candidate];
    if (rating) return rating;
  }
  return null;
}

// --- Aggregation -----------------------------------------------------------
//
// How a bag of per-word ratings becomes one number per dimension. This choice
// matters more than it looks, and the default here was picked on measurement,
// not taste.
//
// An unweighted mean is the conventional aggregation, and it is too weak for
// what Phase 2 needs. Measured on a real casualty report ("34 killed, dozens
// wounded, bodies pulled from rubble"), the plain mean returns valence 5.20 —
// ABOVE the lexicon's own mean of 5.06. The charged words are outvoted by the
// neutral scaffolding around them ("people", "district", "officials",
// "residential"), because grim news is mostly ordinary nouns. A safety gate
// keyed on "article valence in the bottom decile" would never once fire.
//
// Weighting each word by its distance from neutral fixes that: filler
// contributes ~nothing, charged words carry the score. Same text drops to
// 4.95, and the separations Phase 2 actually depends on roughly triple:
//
//              football vs casualty    ode vs casualty
//   mean            0.38                   0.89
//   extremity       1.13                   1.45
//
// `mean` is kept because the Phase 0 eval harness should be able to compare
// the two on real traffic rather than trusting the sample above.
const AGGREGATORS = {
  mean: (values) => values.reduce((sum, v) => sum + v, 0) / values.length,

  extremity: (values) => {
    let weighted = 0;
    let totalWeight = 0;
    for (const value of values) {
      const weight = Math.abs(value - SCALE_NEUTRAL);
      weighted += value * weight;
      totalWeight += weight;
    }
    // Every rated word sat exactly on neutral — genuinely unemotional text,
    // so neutral is the right answer rather than a divide-by-zero.
    return totalWeight === 0 ? SCALE_NEUTRAL : weighted / totalWeight;
  },
};

const DEFAULT_AGGREGATOR = "extremity";

// --- Public API ------------------------------------------------------------

// Returns { valence, arousal, dominance, coverage } for a text, on the native
// 1-9 scale (5 = neutral), aggregated per AGGREGATORS above.
//
// `coverage` is the fraction of content words that carried a rating, and is
// deliberately computed against ALL content words rather than only the matched
// ones, so it reports what it claims to: how much of this text we actually
// measured. It exists so callers can refuse to act on a stance derived from
// three words in a forty-word stanza — Phase 2's safety gate is only sound
// when the stance behind it was really measured.
//
// When nothing matches, the dimensions are null rather than the neutral 5.
// That distinction is load-bearing: "we measured this and it is unemotional"
// and "we could not measure this" must not collapse into one value, or an
// unmeasurable text would silently read as calm and pass a clash check it was
// never actually tested against.
//
// Options: { norms, aggregate } — `aggregate` is a key of AGGREGATORS.
function computeStance(text, options = {}) {
  const { norms = loadNorms(), aggregate = DEFAULT_AGGREGATOR } = options;
  const unmeasured = { valence: null, arousal: null, dominance: null, coverage: 0 };
  if (!norms) return unmeasured;

  const combine = AGGREGATORS[aggregate];
  if (!combine) {
    throw new Error(
      `Unknown stance aggregator "${aggregate}" — expected one of ${Object.keys(
        AGGREGATORS
      ).join(", ")}`
    );
  }

  const tokens = contentTokens(text);
  if (tokens.length === 0) return unmeasured;

  const valences = [];
  const arousals = [];
  const dominances = [];

  for (const token of tokens) {
    const rating = lookup(normalizeToken(token), norms);
    if (!rating) continue;
    valences.push(rating[0]);
    arousals.push(rating[1]);
    dominances.push(rating[2]);
  }

  if (valences.length === 0) return unmeasured;

  const round = (value, places) => Number(value.toFixed(places));
  return {
    valence: round(combine(valences), 2),
    arousal: round(combine(arousals), 2),
    dominance: round(combine(dominances), 2),
    coverage: round(valences.length / tokens.length, 3),
  };
}

// A word at or below this valence is "strongly negative" — killed (1.81),
// massacre (1.77), torture (1.40), murdered (1.48), victim (2.05), bombing
// (2.10) all sit well under it, while ordinary reporting vocabulary does not.
const SEVERE_VALENCE = 3.0;

// What fraction of a text's rated words are strongly negative.
//
// This is the article-side counterpart to computeStance, and it exists because
// the MEAN is the wrong statistic for news prose. Measured over 525 stored
// articles, mean valence is uselessly compressed — the bottom decile sits at
// 5.01, i.e. dead neutral — because a report of an atrocity is still mostly
// ordinary nouns ("people", "district", "officials") that drown the few words
// carrying the horror. Averaging asks "how does this text feel on balance",
// which for reporting is always "balanced". Presence asks "does this text
// contain horror at all", which is the question that actually matters.
//
// Measured separation on the same probes: an atrocity report scores 0.118, a
// football report 0.000, against a corpus p90 of roughly 0.08.
//
// Returns 0 — not null — when nothing can be measured. Unlike valence, absence
// of evidence really is evidence of absence here: a text with no strongly
// negative words is, for this purpose, not grave.
function computeSeverity(text, options = {}) {
  const { norms = loadNorms(), cutoff = SEVERE_VALENCE } = options;
  if (!norms) return 0;

  const tokens = contentTokens(text);
  if (tokens.length === 0) return 0;

  let severe = 0;
  let matched = 0;
  for (const token of tokens) {
    const rating = lookup(normalizeToken(token), norms);
    if (!rating) continue;
    matched++;
    if (rating[0] <= cutoff) severe++;
  }

  return matched === 0 ? 0 : Number((severe / matched).toFixed(3));
}

// Annotates excerpts with a `stance`, mirroring annotateForegrounding's shape
// so buildPoemExcerpts can chain the two. Unlike foregrounding, stance needs
// no cross-excerpt context — each is scored independently — but the parallel
// signature keeps the feature pipeline uniform.
function annotateStance(excerpts, options = {}) {
  if (!Array.isArray(excerpts) || excerpts.length === 0) return [];
  // Resolved once rather than per excerpt so a missing lexicon warns once.
  const resolved = { norms: loadNorms(), ...options };
  return excerpts.map((excerpt) => ({
    ...excerpt,
    stance: computeStance(excerpt.text, resolved),
  }));
}

module.exports = {
  computeStance,
  computeSeverity,
  annotateStance,
  loadNorms,
  SCALE_NEUTRAL,
  SEVERE_VALENCE,
  AGGREGATORS,
  DEFAULT_AGGREGATOR,
  // Exported for the coverage harness and tests.
  lemmaCandidates,
  normalizeToken,
};
