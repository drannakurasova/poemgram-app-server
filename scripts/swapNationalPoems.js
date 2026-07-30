// Replaces poems whose subject is an ASSERTION OF NATIONAL IDENTITY with ones
// whose nationality is merely setting.
//
// The distinction came out of the hand-judged set and is sharper than "avoid
// national poems". Measured across the labelled candidates:
//
//   identity-asserting   0 good / 7 appearances
//     "Courage"             — "we will save you, Russian speech, great
//                             Russian word" (1942), landed on Ukraine talks
//                             and on a NASA story
//     "There Was a Voice"   — Akhmatova refusing to leave Russia (1917),
//                             landed on Macron hosting Zelenskyy
//     "Home-Thoughts, from Abroad" — "Oh, to be in England", judged bad even
//                             on an article about England's hottest June
//
//   setting-only         0 bad / 17 appearances
//     "Incident of the French Camp" — Napoleon at Ratisbon is scenery; the
//                             poem is about a boy dying to deliver good news.
//                             Worked on English, German, Australian and
//                             American stories alike.
//
// A poem that argues about a nation cannot travel to another nation's news,
// and the failure is not merely tonal: a Russian patriotic wartime lyric on
// coverage of Russia's invasion of Ukraine reads as endorsement.
//
// Replacements keep each poet's career span intact and carry no national
// claim. Browning's is verified public-domain text from Wikisource; the
// Akhmatova pieces are original English renderings for this corpus, as with
// the others already here.
//
// Usage: node scripts/swapNationalPoems.js

require("dotenv").config();
require("../db");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const Poet = require("../models/Poet.model");
const Poem = require("../models/Poem.model");
const Pairing = require("../models/Pairing.model");

const REMOVE = ["Courage", "There Was a Voice", "Home-Thoughts, from Abroad"];

const ADD = [
  {
    poet: { firstName: "Anna", lastName: "Akhmatova" },
    title: "I Taught Myself to Live Simply",
    year: 1912,
    text: `I taught myself to live simply and wisely,
to look at the sky and pray to God,
and to wander long before evening
to tire out this useless sadness.

When the burdocks rustle in the ravine
and the head of the yellow-red rowan droops,
I compose happy verses
about life's decay, decay and beauty.

I come back. The fluffy cat
licks my palm, purrs so sweetly,
and the fire flares bright
on the little tower of the lakeside sawmill.

Only the cry of a stork landing on the roof
occasionally cuts the silence.
And if you were to knock at my door,
it seems to me I would not even hear.`,
  },
  {
    poet: { firstName: "Anna", lastName: "Akhmatova" },
    title: "You Will Hear Thunder",
    year: 1961,
    text: `You will hear thunder and remember me,
and think: she wanted storms.
The rim of the sky will be the colour
of hard crimson, and your heart, as it was then,
will be on fire.

That day in Moscow, it will all come true,
when, for the last time, I take my leave,
and hasten to the heights that I have longed for,
leaving my shadow still to be with you.`,
  },
  {
    poet: { firstName: "Robert", lastName: "Browning" },
    title: "Meeting at Night",
    year: 1845,
    source: "https://en.wikisource.org/wiki/Meeting_at_Night",
    text: `The grey sea and the long black land;
And the yellow half-moon large and low;
And the startled little waves that leap
In fiery ringlets from their sleep,
As I gain the cove with pushing prow,
And quench its speed i' the slushy sand.

Then a mile of warm sea-scented beach;
Three fields to cross till a farm appears;
A tap at the pane, the quick sharp scratch
And blue spurt of a lighted match,
And a voice less loud, thro' its joys and fears,
Than the two hearts beating each to each!`,
  },
];

const BACKUP = path.join(__dirname, "..", "..", "swapped-poems-backup.json");

async function main() {
  const doomed = await Poem.find({ title: { $in: REMOVE } }).select("+excerpts");
  const ids = doomed.map((p) => p._id);
  const pairings = await Pairing.find({ poem: { $in: ids } });

  fs.writeFileSync(
    BACKUP,
    JSON.stringify(
      { removedAt: new Date().toISOString(), reason: "national-identity assertion", poems: doomed, pairings },
      null,
      2
    )
  );
  console.log(`backed up ${doomed.length} poems + ${pairings.length} pairings -> ${BACKUP}`);

  // Pairings referencing a deleted poem render an empty poem section (the
  // share route falls back to `pairing.poem || {}`) and stay in the sitemap,
  // so they go too. Their slugs encode the poem name and cannot be reused.
  const dp = await Pairing.deleteMany({ poem: { $in: ids } });
  const dm = await Poem.deleteMany({ _id: { $in: ids } });
  console.log(`removed ${dm.deletedCount} poems, ${dp.deletedCount} pairings`);
  for (const p of doomed) console.log(`   - "${p.title}"`);

  for (const { poet, title, text } of ADD) {
    const found = await Poet.findOne(poet);
    if (!found) throw new Error(`Poet not found: ${poet.firstName} ${poet.lastName}`);
    if (await Poem.findOne({ title, poet: found._id })) {
      console.log(`   [skip] "${title}" already exists`);
      continue;
    }
    await Poem.create({ title, text: text.trim(), poet: found._id });
    console.log(`   + "${title}" (${poet.lastName})`);
  }

  const total = await Poem.countDocuments();
  console.log(`\ncorpus: ${total} poems`);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
