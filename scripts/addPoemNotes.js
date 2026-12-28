// Loads seeds/poem-notes.json onto the poems: what each one is for, the "why
// this poem?" line, and the passage to show. See utils/poemNotes.js.
//
// Safe to run again after editing the file: everything is rewritten from it.
// Poems from the wishlist keep the pairing rules in seeds/wishlist-poems.json;
// the older poems get theirs from here.
//
// Dry run by default. Works on ATLAS_URI (live) with --live, else on local.
//
// Usage:
//   node scripts/addPoemNotes.js [--live] [--apply]
//   node scripts/addPoemNotes.js --remove [--live] [--apply]   (back to the old matching)

require("dotenv").config();
const mongoose = require("mongoose");
require("../models/Poet.model");
const Poem = require("../models/Poem.model");
const Pairing = require("../models/Pairing.model");
const { TOPICS } = require("../utils/contentSafety");
const { embed, cosineSimilarity } = require("../utils/embeddings");
const { buildArticleText, getPoemsWithExcerpts } = require("../utils/poemMatching");
const { buildGist, plain } = require("../utils/poemNotes");
const file = require("../seeds/poem-notes.json");

const LOCAL_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/poemgram-app-server";
const live = process.argv.includes("--live");
const apply = process.argv.includes("--apply");
const remove = process.argv.includes("--remove");

// Share cards cut the line off after this.
const MAX_LINE = 140;
// Stories used to work out each poem's averages.
const SAMPLE = 300;

const keyOf = (title, lastName) => `${title}|${lastName}`;
const mean = (numbers) => numbers.reduce((a, b) => a + b, 0) / numbers.length;
const closest = (story, vectors) => Math.max(...vectors.map((v) => cosineSimilarity(story, v)));

function check(entry, poem) {
  const topics = [...(entry.neverFor || []), ...(entry.onlyFor || [])];
  const unknown = topics.filter((topic) => !TOPICS[topic]);
  if (unknown.length > 0) throw new Error(`${entry.title}: unknown topic ${unknown.join(", ")}`);
  for (const { line, show } of entry.notes) {
    if (line.length > MAX_LINE) throw new Error(`${entry.title}: line is over ${MAX_LINE} characters`);
    if (show && !plain(poem.text).includes(plain(show))) {
      throw new Error(`${entry.title}: "${show}" is not in the poem`);
    }
  }
}

async function sampleStories() {
  const all = await Pairing.find().sort({ _id: 1 }).select("title description content").lean();
  const step = Math.max(1, all.length / SAMPLE);
  const stories = [];
  for (let i = 0; i < all.length; i += step) {
    const article = all[Math.floor(i)];
    stories.push({
      gist: await embed(buildGist(article)),
      full: await embed(buildArticleText(article)),
    });
  }
  return stories;
}

async function main() {
  await mongoose.connect(live ? process.env.ATLAS_URI : LOCAL_URI);
  console.log(`${live ? "LIVE" : "local"} database, ${apply ? "applying" : "dry run"}`);

  // Newly added poems have no passages yet, and the averages need them.
  if (apply && !remove) await getPoemsWithExcerpts();
  const poems = await Poem.find()
    .select("+excerpts +notes +noteAverage +passageAverage")
    .populate("poet", "lastName");
  const entries = new Map(file.poems.map((entry) => [keyOf(entry.title, entry.poet), entry]));
  const known = poems.filter((poem) => entries.has(keyOf(poem.title, poem.poet?.lastName)));
  const without = poems.filter((poem) => !known.includes(poem)).map((poem) => poem.title);
  console.log(`${known.length} of ${poems.length} poems have notes in the file`);
  // A poem without notes can't be chosen once the others have them.
  if (without.length > 0) console.log(`  no notes: ${without.join("; ")}`);

  const stories = remove || !apply ? [] : await sampleStories();
  for (const poem of known) {
    const entry = entries.get(keyOf(poem.title, poem.poet.lastName));
    check(entry, poem);
    if (!apply) continue;

    if (remove) {
      poem.notes = undefined;
      poem.noteAverage = undefined;
      poem.passageAverage = undefined;
      if (entry.neverFor) poem.neverFor = undefined;
      if (entry.onlyFor) poem.onlyFor = undefined;
    } else {
      const notes = [];
      for (const note of entry.notes) notes.push({ ...note, embedding: await embed(note.when) });
      poem.notes = notes;
      const vectors = notes.map((note) => note.embedding);
      const passages = poem.excerpts.map((excerpt) => Array.from(excerpt.embedding));
      poem.noteAverage = mean(stories.map(({ gist }) => closest(gist, vectors)));
      poem.passageAverage = mean(stories.map(({ full }) => closest(full, passages)));
      if (entry.neverFor) poem.neverFor = entry.neverFor;
      if (entry.onlyFor) poem.onlyFor = entry.onlyFor;
    }
    for (const key of ["noteAverage", "passageAverage"]) {
      if (!remove && !Number.isFinite(poem[key])) throw new Error(`${poem.title}: no ${key}`);
    }
  }
  // Saved together at the end, so the site never matches on half the notes.
  if (apply) await Promise.all(known.map((poem) => poem.save()));

  const count = known.reduce((sum, p) => sum + entries.get(keyOf(p.title, p.poet.lastName)).notes.length, 0);
  console.log(`${remove ? "Removed" : "Checked"} ${count} notes${apply && !remove ? " and saved them" : ""}.`);
  if (!apply) console.log("Nothing was changed. Add --apply to do it.");
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
