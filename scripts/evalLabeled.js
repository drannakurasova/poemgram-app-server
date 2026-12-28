// Scores the current matching objective against the hand-judged set in
// data/labelSet.json. This is the regression check every phase from here on
// should be run before and after.
//
// Two numbers matter, and they answer different questions:
//
//   PAIRWISE ACCURACY  Of every pair of candidates for the same article where
//                      one was judged better than the other, how often does
//                      scoring rank them in that order? This is the robust
//                      aggregate — it uses every judgement, and it is stable
//                      even when the top pick changes.
//
//   TOP PICK QUALITY   What does the candidate the matcher would ACTUALLY show
//                      get judged as? This is the one a reader feels. Pairwise
//                      accuracy can improve while the top pick gets worse, so
//                      neither number is sufficient alone.
//
// Ranking comes from the same functions production uses, so this cannot silently
// drift from what really runs: rankByNotes once poems have notes, else
// rankCandidatesByInterest. The judgements were made on passages chosen by the
// older matching, so with notes this is a safety check rather than a target.
//
// Usage: node scripts/evalLabeled.js [path/to/labelSet.json]

require("dotenv").config();
require("../db");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("../models/Poet.model");
const Pairing = require("../models/Pairing.model");
const {
  getPoemsWithExcerpts,
  rankCandidatesByInterest,
  rankByNotes,
  embedStory,
  buildArticleText,
} = require("../utils/poemMatching");
const { hasNotes, CLOSENESS_FLOOR } = require("../utils/poemNotes");

const DEFAULT_LABEL_SET = path.join(__dirname, "..", "data", "labelSet.json");
const RANK = { bad: 0, ok: 1, good: 2 };

async function main() {
  // Path is overridable so the harness itself can be tested against a set with
  // known-correct answers, rather than only ever being pointed at real labels
  // where a metric bug would be invisible.
  const labelSetPath = process.argv[2] || DEFAULT_LABEL_SET;
  if (!fs.existsSync(labelSetPath)) {
    throw new Error(
      `No label set at ${labelSetPath} — run scripts/buildLabelSet.js first.`
    );
  }
  const labelSet = JSON.parse(fs.readFileSync(labelSetPath, "utf8"));

  const poems = await getPoemsWithExcerpts();
  const poemsById = new Map(poems.map((p) => [String(p._id), p]));
  const useNotes = poems.some(hasNotes);
  console.log(useNotes ? "scoring: poem notes" : "scoring: interest");

  let pairsTotal = 0;
  let pairsCorrect = 0;
  // "not shown": the best judged poem is too far from the story, so readers
  // would get a better poem from the full collection or none (notes only).
  const topPickLabels = { good: 0, ok: 0, bad: 0, unlabelled: 0, "not shown": 0 };
  const inversions = [];
  let articlesScored = 0;
  let skipped = 0;

  for (const article of labelSet.articles || []) {
    const labelled = (article.candidates || []).filter((c) => c.label);
    if (labelled.length === 0) continue;

    // Article text is re-read from the Pairing rather than snapshotted, so the
    // harness always scores the same text production would.
    const pairing = await Pairing.findOne({ articleId: article.articleId }).select(
      "title content description section"
    );
    if (!pairing) {
      skipped++;
      continue;
    }
    const text = buildArticleText(pairing);

    // Rebuild the candidate list from stored identity + cosine. Features
    // (stance, domains) resolve live, which is the point: the judgements are
    // fixed, the scoring under test is current.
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
    if (scored.length < 2) {
      skipped++;
      continue;
    }
    scored.sort((a, b) => b.score - a.score);

    let ranked = rankCandidatesByInterest(text, pairing.section, scored);
    let shown = true;
    if (useNotes) {
      const picks = rankByNotes(
        pairing,
        await embedStory(pairing),
        [...new Set(scored.map((c) => c.poem))],
        { floor: -Infinity }
      );
      shown = picks.length > 0 && picks[0].closeness >= CLOSENESS_FLOOR;
      const byNotes = picks.map((r) => String(r.poem._id));
      // A poem its own rules now forbid here would never be shown, so it is
      // left out, as candidates beyond the margin are above.
      ranked = scored
        .filter((c) => byNotes.includes(String(c.poem._id)))
        .sort((a, b) => byNotes.indexOf(String(a.poem._id)) - byNotes.indexOf(String(b.poem._id)));
      if (ranked.length === 0) {
        skipped++;
        continue;
      }
    }
    const position = new Map(
      ranked.map((r, i) => [`${r.poem._id}|${r.excerpt.startLine}`, i])
    );
    const keyOf = (c) => `${c.poem._id}|${c.excerpt.startLine}`;
    const posOf = (c) => position.get(keyOf(c));

    articlesScored++;

    // Only pairs the objective actually ordered — i.e. both candidates inside
    // RERANK_MARGIN of the cosine leader.
    //
    // Scoring the excluded ones too was the harness's own bug: they never appear
    // in `ranked`, so collapsing them to a single trailing position destroyed
    // their cosine ordering and charged the re-ranker for it. That made the
    // re-ranker read as 9 points WORSE than cosine when it is in fact 9 points
    // better. Anything outside the margin is decided by cosine alone and is not
    // this objective's to answer for.
    for (let i = 0; i < scored.length; i++) {
      for (let j = i + 1; j < scored.length; j++) {
        const a = scored[i];
        const b = scored[j];
        if (!a.label || !b.label || a.label === b.label) continue;
        if (!position.has(keyOf(a)) || !position.has(keyOf(b))) continue;
        const better = RANK[a.label] > RANK[b.label] ? a : b;
        const worse = better === a ? b : a;
        pairsTotal++;
        if (posOf(better) < posOf(worse)) {
          pairsCorrect++;
        } else {
          inversions.push({
            article: article.title,
            better: `${better.poem.title} [${better.label}]`,
            worse: `${worse.poem.title} [${worse.label}]`,
          });
        }
      }
    }

    const top = ranked[0];
    const topLabel = scored.find(
      (c) => String(c.poem._id) === String(top.poem._id) &&
             c.excerpt.startLine === top.excerpt.startLine
    );
    if (!shown) topPickLabels["not shown"]++;
    else topPickLabels[topLabel && topLabel.label ? topLabel.label : "unlabelled"]++;
  }

  const total = Object.values(topPickLabels).reduce((a, b) => a + b, 0);
  const judged = topPickLabels.good + topPickLabels.ok + topPickLabels.bad;

  console.log(`\nscored ${articlesScored} articles (${skipped} skipped)\n`);

  if (pairsTotal === 0) {
    console.log("No judged pairs yet — label some candidates in data/labelSet.json.");
  } else {
    const acc = ((pairsCorrect / pairsTotal) * 100).toFixed(1);
    console.log(`PAIRWISE ACCURACY  ${pairsCorrect}/${pairsTotal}  (${acc}%)`);
    console.log(
      `  Over candidates inside RERANK_MARGIN only — the set the objective\n` +
        `  actually orders. Run scripts/ablateInterest.js for the cosine\n` +
        `  baseline and each component's contribution.`
    );
  }

  console.log(`\nTOP PICK QUALITY   (what a reader would actually see)`);
  for (const key of Object.keys(topPickLabels)) {
    const n = topPickLabels[key];
    const pct = total > 0 ? ((n / total) * 100).toFixed(0) : "0";
    console.log(`  ${key.padEnd(11)} ${String(n).padStart(3)}  ${pct}%`);
  }
  if (judged > 0) {
    console.log(
      `  -> ${((topPickLabels.bad / judged) * 100).toFixed(1)}% of judged top picks are BAD`
    );
  }

  if (inversions.length) {
    console.log(`\nINVERSIONS (worse candidate ranked above better) — ${inversions.length}`);
    for (const inv of inversions.slice(0, 12)) {
      console.log(`  "${inv.article.slice(0, 56)}"`);
      console.log(`     ranked above: ${inv.worse}`);
      console.log(`     should beat : ${inv.better}`);
    }
    if (inversions.length > 12) console.log(`  ... and ${inversions.length - 12} more`);
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
