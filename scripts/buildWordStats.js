// Builds data/wordStats.json — the document-frequency table the foregrounding
// scorer uses to judge how unusual an excerpt's vocabulary is (see
// utils/foregrounding.js).
//
// "Document" here means one poem, so a word's DF is the number of poems it
// appears in. That makes rarity relative to the POETIC corpus rather than to
// English at large, which is the right baseline for the question being asked:
// among the stanzas of poems we actually own, which one reaches for unusual
// language?
//
// Re-run this after a meaningful number of poems are added, then re-run
// scripts/rescoreFeatures.js (or just bump FEATURES_VERSION) so stored
// foregrounding scores reflect the new baseline.
//
// Usage: node scripts/buildWordStats.js

require("dotenv").config();
require("../db");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const Poem = require("../models/Poem.model");
const { contentTokens } = require("../utils/foregrounding");

const OUTPUT_PATH = path.join(__dirname, "..", "data", "wordStats.json");

async function main() {
  const poems = await Poem.find().select("title text");
  if (poems.length === 0) {
    throw new Error("No poems found — nothing to build statistics from.");
  }

  // Document frequency: how many distinct poems each token appears in. Counted
  // per-poem with a Set so a word repeated 40 times in one poem still only
  // contributes 1 — otherwise a single refrain-heavy poem would make its
  // vocabulary look common corpus-wide.
  const documentFrequency = Object.create(null);
  for (const poem of poems) {
    const seen = new Set(contentTokens(`${poem.title || ""}\n${poem.text || ""}`));
    for (const token of seen) {
      documentFrequency[token] = (documentFrequency[token] || 0) + 1;
    }
  }

  const stats = {
    generatedAt: new Date().toISOString(),
    documentCount: poems.length,
    documentFrequency,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(stats, null, 2));

  const distinct = Object.keys(documentFrequency).length;
  console.log(
    `Wrote ${OUTPUT_PATH}\n  ${poems.length} poems, ${distinct} distinct content words`
  );

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
