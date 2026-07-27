// Refreshes the text-derived excerpt features (foregrounding, stance, and
// later source domains) on every poem whose stored featuresVersion is behind
// the current FEATURES_VERSION.
//
// This is exactly what getPoemsWithExcerpts does lazily on its next call — the
// script just lets you run the migration deliberately, and see the result,
// instead of having the first request after a deploy absorb it. Embeddings are
// never regenerated: features are derived from excerpt text alone.
//
// Run after bumping FEATURES_VERSION or rebuilding data/wordStats.json.
//
// Usage: node scripts/rescoreFeatures.js

require("dotenv").config();
require("../db");
const mongoose = require("mongoose");
require("../models/Poet.model"); // registers "Poet" for the .populate("poet") below
const { getPoemsWithExcerpts } = require("../utils/poemMatching");

async function main() {
  const poems = await getPoemsWithExcerpts();

  let excerptCount = 0;
  let foregroundedCount = 0;
  let stancedCount = 0;
  let domainedCount = 0;
  const coverages = [];
  const valences = [];

  for (const poem of poems) {
    for (const excerpt of poem.excerpts) {
      excerptCount++;
      if (typeof excerpt.foregrounding === "number") foregroundedCount++;
      if (excerpt.stance && typeof excerpt.stance.valence === "number") {
        stancedCount++;
        coverages.push(excerpt.stance.coverage);
        valences.push(excerpt.stance.valence);
      }
      if (excerpt.sourceDomains && excerpt.sourceDomains.length > 0) domainedCount++;
    }
  }

  console.log(`${poems.length} poems, ${excerptCount} excerpts`);
  console.log(`  foregrounding: ${foregroundedCount}/${excerptCount}`);
  console.log(`  stance:        ${stancedCount}/${excerptCount}`);
  console.log(`  sourceDomains: ${domainedCount}/${excerptCount} (an excerpt with no`);
  console.log(`                 governing image is a normal result, not a gap)`);

  if (foregroundedCount < excerptCount) {
    console.warn(
      `  ${excerptCount - foregroundedCount} excerpt(s) missing a foregrounding ` +
        "score — these fall back to pure cosine selection (pre-Phase-1 behaviour)."
    );
  }
  if (stancedCount < excerptCount) {
    console.warn(
      `  ${excerptCount - stancedCount} excerpt(s) have no measurable stance — ` +
        "any stance-based rule must treat these as unknown, not as neutral."
    );
  }

  // The corpus-wide spread is what the Phase 2 clash rule gets calibrated
  // against, so print it here rather than making it a separate exercise: the
  // coverage percentiles say where "adequate coverage" can honestly be drawn,
  // and the valence percentiles say what counts as a high- or low-valence
  // excerpt *for this corpus* rather than for English at large.
  if (valences.length > 0) {
    const at = (values, q) => {
      const sorted = [...values].sort((a, b) => a - b);
      return sorted[Math.floor(q * (sorted.length - 1))].toFixed(2);
    };
    console.log(
      `\n  stance coverage  p10=${at(coverages, 0.1)} p50=${at(coverages, 0.5)} ` +
        `p90=${at(coverages, 0.9)}`
    );
    console.log(
      `  excerpt valence  p10=${at(valences, 0.1)} p50=${at(valences, 0.5)} ` +
        `p90=${at(valences, 0.9)}`
    );
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
