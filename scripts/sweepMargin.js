// Sweeps RERANK_MARGIN against the hand-judged set to find how much room the
// re-ranker should get.
//
// The margin decides how far below the cosine leader a candidate may sit and
// still be re-rankable. Too tight and the re-ranker has nothing to choose
// between; too loose and it can promote a semantically weak poem over a strong
// one. The ablation showed the re-ranker beats cosine by ~9 points on the set it
// orders, which makes "does it deserve more room?" the obvious next question.
//
// METRIC: top-pick quality only, deliberately.
//
// Pairwise accuracy is NOT comparable across margins — widening the margin
// changes which pairs are being scored, so the denominator moves with the knob
// and the numbers cannot be lined up. Top pick is one judgement per article at
// every setting, and is also exactly what production does and what a reader
// sees.
//
// RESOLUTION: with ~31 judged articles, one article is ~3 percentage points.
// Treat anything under about 6 points as noise.
//
// Usage: node scripts/sweepMargin.js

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

const MARGINS = [0.02, 0.03, 0.05, 0.08, 0.12, 0.16, 0.2, 0.3, 1.0];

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

function evaluate(cases, margin) {
  const top = { good: 0, ok: 0, bad: 0, unlabelled: 0 };
  let eligible = 0;
  for (const kase of cases) {
    const ranked = rankCandidatesByInterest(kase.text, kase.section, kase.scored, {
      margin,
    });
    eligible += ranked.length;
    const winner = ranked[0];
    const match = kase.scored.find(
      (c) => String(c.poem._id) === String(winner.poem._id) &&
             c.excerpt.startLine === winner.excerpt.startLine
    );
    top[match && match.label ? match.label : "unlabelled"]++;
  }
  const judged = top.good + top.ok + top.bad;
  return {
    top,
    eligible: eligible / cases.length,
    goodPct: judged ? (top.good / judged) * 100 : 0,
    badPct: judged ? (top.bad / judged) * 100 : 0,
  };
}

async function main() {
  const poems = await getPoemsWithExcerpts();
  const poemsById = new Map(poems.map((p) => [String(p._id), p]));
  const cases = await loadCases(poemsById);

  console.log(`\n${cases.length} judged articles — one article is ~${(100 / cases.length).toFixed(1)} points\n`);
  console.log("margin   eligible   good   ok  bad     good%    bad%");
  for (const margin of MARGINS) {
    const r = evaluate(cases, margin);
    const label = margin >= 1 ? "  all" : margin.toFixed(2);
    console.log(
      `  ${label}     ${r.eligible.toFixed(1).padStart(4)}    ` +
        `${String(r.top.good).padStart(4)} ${String(r.top.ok).padStart(4)} ${String(r.top.bad).padStart(4)}    ` +
        `${r.goodPct.toFixed(1).padStart(5)}%  ${r.badPct.toFixed(1).padStart(5)}%`
    );
  }
  console.log(
    "\n`eligible` is the mean number of candidates the re-ranker got to choose\n" +
      "between. At margin 1.0 it sees all of them, which is the ceiling for what\n" +
      "re-ranking alone can do on this candidate pool."
  );

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
