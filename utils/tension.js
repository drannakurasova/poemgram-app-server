// Measures the DISTANCE between an article and a candidate poem excerpt across
// four independent axes — the "tension" half of I. A. Richards' account of how
// a metaphor works.
//
// Richards' claim is that a figure earns its keep from the gap between its two
// halves, not from their similarity: a comparison between near-identical things
// is a paraphrase and tells you nothing. Cosine similarity can only measure the
// ground (what the two texts share), so on its own it drives relentlessly toward
// paraphrase — the poem that restates the news in verse scores highest. These
// numbers measure the opposite quantity, so the objective can prefer a pairing
// that is close enough to connect and far enough to be worth reading.
//
// Every axis returns a distance in [0, 1], or null when it genuinely cannot be
// measured. Null is not zero: "these two are equally modern" and "we don't know
// when this poet lived" must not collapse into the same number, or an unmeasured
// axis silently reads as agreement. Callers decide how to treat nulls.
//
// This module only MEASURES. It deliberately does not decide how the axes trade
// off against the ground term — that is the objective's job.

const { computeStance } = require("./stance");
const { tokenize } = require("./textTokens");

// --- Era --------------------------------------------------------------------
//
// Normalised by RANK within the corpus, not by year. The corpus spans 2,622
// years but 110 of 135 poems sit in 1700-1999, so a linear map would squash
// almost everything into a tenth of the range and let Sappho and Ovid dominate
// the axis by themselves. Rank spreads the poets we actually own across the
// full [0, 1] and is self-calibrating as the corpus grows.

// Builds the sorted list of birth years the ranking is measured against. Call
// once per batch and pass the result to eraDistance.
function buildEraIndex(poems) {
  const years = [];
  for (const poem of poems) {
    const born = poem.poet && poem.poet.bornIn;
    if (typeof born === "number" && Number.isFinite(born)) years.push(born);
  }
  return years.sort((a, b) => a - b);
}

// How far in the past this poet sits relative to the rest of the corpus: 0 for
// the most recent poet we own, 1 for the most ancient. Articles are always
// contemporary, so distance from "now" is just the poet's rank reversed.
function eraDistance(bornIn, eraIndex) {
  if (typeof bornIn !== "number" || !Number.isFinite(bornIn)) return null;
  if (!Array.isArray(eraIndex) || eraIndex.length < 2) return null;

  let below = 0;
  for (const year of eraIndex) {
    if (year < bornIn) below++;
  }
  return 1 - below / (eraIndex.length - 1);
}

// --- Register ---------------------------------------------------------------
//
// How formal a text's surface is. Not a judgement of quality — a plain modern
// lyric and a Guardian match report can both be excellent — but the gap between
// registers is part of what makes a pairing feel like a reach.

// Markers that only survive in elevated or archaic English. Deliberately
// closed-class: these are grammatical words, so they signal register rather
// than subject, which content words would confound.
const ARCHAISMS = new Set([
  "thee","thou","thy","thine","ye","hath","doth","dost","art","wert","shalt",
  "ere","oft","nay","yea","hence","whence","thither","hither","tis","twas",
  "oer","neath","mid","unto","upon","whilst","amongst","betwixt","alas","lo",
]);

// Contractions are the clearest informality marker in modern prose. Counted on
// the raw text because the tokeniser strips apostrophes.
const CONTRACTION = /\b\w+'(s|t|re|ve|ll|d|m)\b/gi;

// Returns [0, 1], higher = more formal. Three cheap surface signals, equally
// weighted: archaism density, long-word density, and the absence of
// contractions. None is decisive alone; together they separate verse from
// reporting without needing to understand either.
function computeFormality(text) {
  const tokens = tokenize(text);
  if (tokens.length === 0) return null;

  let archaic = 0;
  let long = 0;
  for (const token of tokens) {
    if (ARCHAISMS.has(token)) archaic++;
    if (token.length >= 8) long++;
  }

  const contractions = (String(text).match(CONTRACTION) || []).length;

  // Archaisms are rare even in very old verse, so a small density is a strong
  // signal — scaled so ~3% saturates rather than requiring an implausible rate.
  const archaicScore = Math.min(1, archaic / tokens.length / 0.03);
  const longScore = Math.min(1, long / tokens.length / 0.25);
  const plainScore = 1 - Math.min(1, contractions / tokens.length / 0.03);

  return (archaicScore + longScore + plainScore) / 3;
}

function registerDistance(articleText, excerptText) {
  const a = computeFormality(articleText);
  const b = computeFormality(excerptText);
  if (a === null || b === null) return null;
  return Math.abs(a - b);
}

// --- Stance -----------------------------------------------------------------
//
// Euclidean distance across valence/arousal/dominance, normalised by the
// largest gap the 1-9 scale allows.
//
// Known weakness, measured: article stance is badly compressed (valence p10
// 5.01 to p90 6.21 against the excerpts' 4.88-6.73), because news prose dilutes
// its own affect with ordinary vocabulary. So this axis mostly reports where the
// EXCERPT sits rather than a true contrast between the two texts. Kept because
// it is cheap and the arousal/dominance dimensions are less compressed than
// valence, but it should not be weighted as if it were a strong signal.
const STANCE_MAX_DISTANCE = Math.sqrt(3 * 8 * 8);

function stanceDistance(articleStance, excerptStance) {
  if (!articleStance || !excerptStance) return null;
  const dims = ["valence", "arousal", "dominance"];
  let sum = 0;
  for (const dim of dims) {
    const a = articleStance[dim];
    const b = excerptStance[dim];
    // Number.isFinite, not typeof: `typeof NaN === "number"`, so a typeof guard
    // lets NaN through and it then propagates silently through the arithmetic
    // into the final score. Stored stances can carry NaN, so this is load-bearing.
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    sum += (a - b) ** 2;
  }
  return Math.sqrt(sum) / STANCE_MAX_DISTANCE;
}

// --- Domain -----------------------------------------------------------------
//
// How differently the two texts are imagining, over the source-domain profile.
// Jaccard distance on the set of domains each text registers: 0 when they think
// in exactly the same registers, 1 when they share none.
//
// Returns null when either text registers no domain at all — which is common
// (only about a quarter of excerpts and a small minority of articles do). An
// absent profile is not a distant one, and scoring it as maximum distance would
// reward plain-spoken texts for having nothing to compare.
function domainDistance(articleDomains, excerptDomains) {
  const a = new Set((articleDomains || []).map((d) => d.name));
  const b = new Set((excerptDomains || []).map((d) => d.name));
  if (a.size === 0 || b.size === 0) return null;

  let shared = 0;
  for (const name of a) {
    if (b.has(name)) shared++;
  }
  const union = a.size + b.size - shared;
  return union === 0 ? null : 1 - shared / union;
}

// --- Combined ---------------------------------------------------------------
//
// Weights are PROVISIONAL. They are set from what each axis was measured to be
// worth rather than from theory: domain and era spread widely across the corpus
// and are trustworthy, register is a coarse surface proxy, and stance is known
// to be compressed on the article side (see above).
//
// Deliberately renormalised over the axes that could actually be measured, so a
// pairing is never penalised for a missing signal — a poet with no birth year
// gets a tension score from the remaining three axes rather than a depressed one
// from four with a zero in it.
const TENSION_WEIGHTS = { domain: 0.35, era: 0.3, register: 0.2, stance: 0.15 };

function computeTension(input = {}) {
  const {
    articleText,
    excerptText,
    articleStance,
    excerptStance,
    articleDomains,
    excerptDomains,
    bornIn,
    eraIndex,
  } = input;

  const axes = {
    domain: domainDistance(articleDomains, excerptDomains),
    era: eraDistance(bornIn, eraIndex),
    register: registerDistance(articleText, excerptText),
    stance: stanceDistance(
      articleStance || (articleText ? computeStance(articleText) : null),
      excerptStance
    ),
  };

  let weighted = 0;
  let totalWeight = 0;
  for (const [name, value] of Object.entries(axes)) {
    if (value === null) continue;
    weighted += value * TENSION_WEIGHTS[name];
    totalWeight += TENSION_WEIGHTS[name];
  }

  return {
    ...axes,
    // null rather than 0 when nothing could be measured at all, so the objective
    // can fall back to the ground term instead of scoring a confident zero.
    total: totalWeight === 0 ? null : Number((weighted / totalWeight).toFixed(4)),
    measured: totalWeight === 0 ? 0 : Number((totalWeight).toFixed(3)),
  };
}

module.exports = {
  computeTension,
  buildEraIndex,
  eraDistance,
  registerDistance,
  stanceDistance,
  domainDistance,
  computeFormality,
  TENSION_WEIGHTS,
};
