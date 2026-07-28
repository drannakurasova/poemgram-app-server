// Measures what each re-ranking rule is actually worth, by switching it off and
// re-scoring against the hand-judged set in data/labelSet.json.
//
// Motivated by the first labelled evaluation, where the full re-ranker scored
// BELOW plain cosine — 43.1% pairwise against 52.3%. That says the layer as a
// whole is harmful but not which part, and the parts pull in different
// directions, so they have to be separated before anything is cut.
//
// Read the output as: a component whose removal RAISES accuracy is costing you.
//
// Usage: node scripts/ablateInterest.js

require("dotenv").config();
require("../db");
const mongoose = require("mongoose");
require("../models/Poet.model");
const Pairing = require("../models/Pairing.model");
const labelSet = require("../data/labelSet.json");
const {
  getPoemsWithExcerpts,
  rankCandidatesByInterest,
  buildArticleText,
} = require("../utils/poemMatching");
const { INTEREST_COMPONENTS } = require("../utils/matchExplain");

const RANK = { bad: 0, ok: 1, good: 2 };

// Builds the judged candidate list per article once, so every ablation is
// scored over identical inputs and only the objective differs.
async function loadCases(poemsById) {
  const cases = [];
  for (const article of labelSet.articles) {
    if (!article.candidates.some((c) => c.label)) continue;
    const pairing = await Pairing.findOne({ articleId: article.articleId }).select(
      "title content description section"
    );
    if (!pairing) continue;

    const scored = [];
    for (const c of article.candidates) {
      const poem = poemsById.get(c.poemId);
      if (!poem) continue;
      const excerpt = (poem.excerpts || []).find(
        (e) => e.startLine === c.startLine && e.endLine === c.endLine
      );
      if (!excerpt) continue;
      scored.push({ poem, excerpt, score: c.cosine, label: c.label });
    }
    if (scored.length < 2) continue;
    scored.sort((a, b) => b.score - a.score);
    cases.push({ text: buildArticleText(pairing), section: pairing.section, scored });
  }
  return cases;
}

// Scored over the ELIGIBLE set only — the candidates within RERANK_MARGIN of the
// cosine leader, which is the only set the re-ranker ever reorders.
//
// This distinction is load-bearing. Measuring over all candidates makes the
// re-ranker look far worse than it is, because everything outside the margin
// gets collapsed to one position and its cosine ordering is destroyed. That is
// an artefact of the margin, not of the rules being tested, and it cost a
// wrong conclusion ("the layer is 9 points worse than cosine") before it was
// caught by the all-components-off sanity row.
//
// The margin depends only on cosine, so the eligible set is identical across
// every objective compared here.
function measure(cases, order) {
  let pairs = 0;
  let correct = 0;
  let eligibleTotal = 0;
  const top = { good: 0, ok: 0, bad: 0 };

  for (const kase of cases) {
    const ranked = order(kase);
    const inRanked = new Set(
      ranked.map((x) => `${x.poem._id}|${x.excerpt.startLine}`)
    );
    eligibleTotal += ranked.length;

    const posOf = (c) =>
      ranked.findIndex(
        (x) => String(x.poem._id) === String(c.poem._id) &&
               x.excerpt.startLine === c.excerpt.startLine
      );

    for (let i = 0; i < kase.scored.length; i++) {
      for (let j = i + 1; j < kase.scored.length; j++) {
        const a = kase.scored[i];
        const b = kase.scored[j];
        if (!a.label || !b.label || a.label === b.label) continue;
        // Only pairs the objective actually got to order.
        if (!inRanked.has(`${a.poem._id}|${a.excerpt.startLine}`)) continue;
        if (!inRanked.has(`${b.poem._id}|${b.excerpt.startLine}`)) continue;
        const better = RANK[a.label] > RANK[b.label] ? a : b;
        const worse = better === a ? b : a;
        pairs++;
        if (posOf(better) < posOf(worse)) correct++;
      }
    }
    const winner = ranked[0];
    const match = kase.scored.find(
      (c) => String(c.poem._id) === String(winner.poem._id) &&
             c.excerpt.startLine === winner.excerpt.startLine
    );
    if (match && match.label) top[match.label]++;
  }

  const judged = top.good + top.ok + top.bad;
  return {
    pairs,
    correct,
    eligible: eligibleTotal / cases.length,
    accuracy: pairs ? (correct / pairs) * 100 : 0,
    badTop: judged ? (top.bad / judged) * 100 : 0,
    top,
  };
}

async function main() {
  const poems = await getPoemsWithExcerpts();
  const poemsById = new Map(poems.map((p) => [String(p._id), p]));
  const cases = await loadCases(poemsById);
  console.log(`\n${cases.length} judged articles\n`);

  const rank = (without) => (kase) =>
    rankCandidatesByInterest(kase.text, kase.section, kase.scored, new Map(), without);

  // The cosine baseline is scored over the SAME eligible set, ordered by cosine,
  // so the comparison isolates the objective rather than the margin.
  const cosineOrder = (kase) =>
    rank(INTEREST_COMPONENTS)(kase).slice().sort((a, b) => b.score - a.score);

  const rows = [];
  rows.push(["cosine only (no re-ranking)", measure(cases, cosineOrder)]);
  rows.push(["full re-ranker (current)", measure(cases, rank([]))]);
  for (const component of INTEREST_COMPONENTS) {
    rows.push([`  without ${component}`, measure(cases, rank([component]))]);
  }
  // Everything off is equivalent to cosine order, and is included as a check
  // that the ablation switches really do disable what they claim to.
  rows.push(["all components off (sanity)", measure(cases, rank(INTEREST_COMPONENTS))]);

  const base = rows[1][1].accuracy;
  console.log("objective                       pairwise    delta    bad top pick");
  for (const [name, m] of rows) {
    const delta = name.startsWith("  without")
      ? `${m.accuracy - base >= 0 ? "+" : ""}${(m.accuracy - base).toFixed(1)}`
      : "";
    console.log(
      `  ${name.padEnd(30)} ${m.accuracy.toFixed(1).padStart(5)}%  ${delta.padStart(6)}   ` +
        `${m.badTop.toFixed(1).padStart(5)}%   (${m.correct}/${m.pairs})`
    );
  }
  console.log(
    "\nA component whose removal shows a POSITIVE delta is hurting ranking."
  );

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
