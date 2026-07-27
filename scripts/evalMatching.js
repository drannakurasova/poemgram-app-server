// One-off evaluation harness for the news<->poem matching pipeline.
//
// Re-runs current matching against a sample of already-persisted Pairings,
// read-only (never writes a Pairing), and reports where the poem the live
// pipeline would pick *today* differs from the poem it originally picked —
// useful both as a baseline snapshot before changing scoring logic, and as
// a regression check afterwards. Pairings are sorted best-voted first, since
// those are the ones a scoring change must not regress.
//
// Usage: node scripts/evalMatching.js [limit]

require("dotenv").config();
require("../db");
const mongoose = require("mongoose");
require("../models/Poet.model"); // registers "Poet" for getPoemsWithExcerpts' .populate("poet")
const Pairing = require("../models/Pairing.model");
const { embed } = require("../utils/embeddings");
const {
  getPoemsWithExcerpts,
  rankPoemsByExcerpt,
  buildArticleText,
} = require("../utils/poemMatching");

const DEFAULT_LIMIT = 30;
const TOP_N = 5;

function poemLabel(poem) {
  const poet = poem.poet ? poem.poet.lastName || poem.poet.firstName : null;
  return poet ? `${poem.title} (${poet})` : poem.title;
}

function voteScore(feedback) {
  return (feedback?.up || 0) - (feedback?.down || 0);
}

// Re-ranks every poem against one persisted pairing's article snapshot and
// reports where today's top picks land relative to what was actually chosen
// at match time.
async function evaluatePairing(pairing, poems, poemsById) {
  const article = {
    title: pairing.title,
    content: pairing.content,
    description: pairing.description,
  };
  const text = buildArticleText(article);
  if (!text) return null;

  const embedding = await embed(text);
  const ranked = rankPoemsByExcerpt(embedding, poems);
  const rankOfOriginal = ranked.findIndex(
    (r) => String(r.poem._id) === String(pairing.poem)
  );

  return {
    top: ranked.slice(0, TOP_N),
    originalPoem: poemsById.get(String(pairing.poem)),
    rankOfOriginal, // -1 if it no longer clears the threshold at all
  };
}

async function main() {
  const limit = Number(process.argv[2]) || DEFAULT_LIMIT;

  const poems = await getPoemsWithExcerpts();
  const poemsById = new Map(poems.map((p) => [String(p._id), p]));

  const pairings = await Pairing.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("title content description poem matchScore feedback slug");

  pairings.sort((a, b) => voteScore(b.feedback) - voteScore(a.feedback));

  console.log(
    `Evaluating ${pairings.length} pairings against ${poems.length} poems...\n`
  );

  for (const pairing of pairings) {
    let result;
    try {
      result = await evaluatePairing(pairing, poems, poemsById);
    } catch (error) {
      console.error(`[skip] ${pairing.slug}: ${error.message}`);
      continue;
    }
    if (!result) continue;

    const { top, originalPoem, rankOfOriginal } = result;
    const votes = `+${pairing.feedback?.up || 0}/-${pairing.feedback?.down || 0}`;
    const today =
      rankOfOriginal === 0
        ? "SAME"
        : rankOfOriginal < 0
        ? "below threshold"
        : `now rank ${rankOfOriginal + 1}`;

    console.log(`${pairing.slug}  [${votes}]  ${today}`);
    console.log(
      `  was:  ${originalPoem ? poemLabel(originalPoem) : "(deleted poem)"} — ${pairing.matchScore}`
    );
    console.log(
      `  now:  ${top.map((r) => `${poemLabel(r.poem)} (${r.score.toFixed(3)})`).join(" | ")}`
    );
    console.log("");
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
