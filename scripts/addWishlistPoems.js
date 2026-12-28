// Loads seeds/wishlist-poems.json: the poems from docs/poem-wishlist.md, each
// with its source, its first-publication year and its pairing rules (`neverFor`
// and `onlyFor`, applied by utils/contentSafety.js).
//
// Safe to run again: a poem whose title is already there under the same poet is
// left alone, apart from refreshing its pairing rules. New poets get a birth
// year and a portrait but no biography yet.
//
// A poem with `availableFrom` is skipped until that date: its poet is in
// copyright until then.
//
// Dry run by default. Works on ATLAS_URI (live) with --live, else on local.
//
// Usage:
//   node scripts/addWishlistPoems.js [--live] [--apply]
//   node scripts/addWishlistPoems.js --remove [--live] [--apply]   (takes them out again)

require("dotenv").config();
const mongoose = require("mongoose");
const Poet = require("../models/Poet.model");
const Poem = require("../models/Poem.model");
const Pairing = require("../models/Pairing.model");
const { TOPICS } = require("../utils/contentSafety");
const seed = require("../seeds/wishlist-poems.json");

const LOCAL_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/poemgram-app-server";
const live = process.argv.includes("--live");
const apply = process.argv.includes("--apply");
const remove = process.argv.includes("--remove");

const sameRules = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);

async function add() {
  const today = new Date().toISOString().slice(0, 10);
  const counts = { poems: 0, rules: 0, kept: 0 };
  const newPoets = new Set();

  for (const item of seed.poems) {
    const unknown = [...(item.neverFor || []), ...(item.onlyFor || [])].filter((t) => !TOPICS[t]);
    if (unknown.length > 0) throw new Error(`${item.title}: unknown topic ${unknown.join(", ")}`);

    if (item.availableFrom && item.availableFrom > today) {
      console.log(`  wait   ${item.title} (from ${item.availableFrom})`);
      continue;
    }

    const { firstName, lastName, bornIn, image, isNew } = seed.poets[item.poet];
    let poet = await Poet.findOne({ firstName, lastName });
    if (!poet) {
      // A typo in a name would otherwise quietly create a second Blake.
      if (!isNew) throw new Error(`Expected ${firstName} ${lastName} to be in the library`);
      newPoets.add(item.poet);
      poet = new Poet({ firstName, lastName, bornIn, image });
      if (apply) await poet.save();
    }

    const existing = await Poem.findOne({ poet: poet._id, title: item.title });
    if (existing) {
      if (sameRules(existing.neverFor, item.neverFor) && sameRules(existing.onlyFor, item.onlyFor)) {
        counts.kept++;
        continue;
      }
      counts.rules++;
      existing.neverFor = item.neverFor;
      existing.onlyFor = item.onlyFor;
      if (apply) await existing.save();
      continue;
    }

    counts.poems++;
    if (apply) {
      await Poem.create({
        title: item.title,
        text: item.text,
        poet: poet._id,
        neverFor: item.neverFor,
        onlyFor: item.onlyFor,
      });
    }
  }

  console.log(
    `${apply ? "Added" : "Would add"} ${counts.poems} poems and ${newPoets.size} poets; ` +
      `${counts.rules} rule updates; ${counts.kept} already there.`
  );
}

// Takes the seed's poems out again, and the poets it created if nothing else
// uses them. Stops if readers already have pairings that use these poems:
// hide those with setPoemVisibility.js instead, so shared links are dealt with.
async function takeOut() {
  const poemIds = [];
  const poetIds = new Set();
  for (const item of seed.poems) {
    const { firstName, lastName, isNew } = seed.poets[item.poet];
    const poet = await Poet.findOne({ firstName, lastName });
    const poem = poet && (await Poem.findOne({ poet: poet._id, title: item.title }));
    if (poem) poemIds.push(poem._id);
    if (poet && isNew) poetIds.add(String(poet._id));
  }
  const used = await Pairing.countDocuments({ poem: { $in: poemIds } });
  console.log(`${poemIds.length} poems found, ${used} pairings use them.`);
  if (used > 0) throw new Error("Not removing poems that have pairings.");
  if (!apply) return;
  await Poem.deleteMany({ _id: { $in: poemIds } });
  for (const id of poetIds) {
    if ((await Poem.countDocuments({ poet: id })) === 0) await Poet.deleteOne({ _id: id });
  }
  console.log("Removed.");
}

async function main() {
  const uri = live ? process.env.ATLAS_URI : LOCAL_URI;
  if (!uri) throw new Error("ATLAS_URI is not set");
  await mongoose.connect(uri);
  console.log(`${live ? "LIVE" : "Local"} database "${mongoose.connection.name}"${apply ? "" : " (dry run)"}`);
  await (remove ? takeOut() : add());
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
