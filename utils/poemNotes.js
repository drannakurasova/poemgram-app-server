// Matching by what a poem is FOR.
//
// Comparing a story with a slice of a poem's wording finds shared vocabulary
// and mood, but it can't know that "Casey at the Bat" is about a star who fails
// when it matters. So each poem carries a few notes, written by hand in
// seeds/poem-notes.json and loaded by scripts/addPoemNotes.js:
//
//   when  the kind of story the poem suits (this is what gets matched)
//   line  the "why this poem?" sentence readers see. It only ever says something
//         true about the poem, so it can't make a false claim about the story.
//   show  a few words marking the passage to quote, so that the passage on the
//         card is the one the line talks about

const { cosineSimilarity } = require("./embeddings");

// How much of a poem's own average is taken off its score. Some notes sit close
// to nearly every story; without this they would win far too often.
const OWN_AVERAGE_WEIGHT = 0.5;
// How much the poem's wording still counts next to its notes.
const PASSAGE_WEIGHT = 0.15;

// Below this a story gets no poem. In a blind check of 40 recent stories
// (27 Dec 2026), none of the picks under 0.24 was judged good.
const CLOSENESS_FLOOR = 0.24;

const PASSAGE_LINES = 8;

function hasNotes(poem) {
  return Array.isArray(poem?.notes) && poem.notes.some((note) => note.embedding?.length > 0);
}

// What the story is about, in brief. Headline and standfirst are closer in
// length and tone to a note than the full text is, so they compare better.
function buildGist(article) {
  return [article.title, article.description].filter(Boolean).join(". ").trim();
}

// The poem's best note for this story: { note, similarity }, or null.
function closestNote(poem, gistEmbedding) {
  let best = null;
  for (const note of poem.notes || []) {
    const similarity = cosineSimilarity(gistEmbedding, note.embedding);
    if (!best || similarity > best.similarity) best = { note, similarity };
  }
  return best;
}

// How well poem and story fit, in one number. `passageScore` is the cosine of
// the poem's best-matching passage with the full story.
function closenessOf(poem, similarity, passageScore) {
  return (
    similarity -
    OWN_AVERAGE_WEIGHT * (poem.noteAverage || 0) +
    PASSAGE_WEIGHT * (passageScore - (poem.passageAverage || 0))
  );
}

// Quote marks and dashes differ between editions, and line breaks fall anywhere.
function plain(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

// The passage a note points at: a stored excerpt if one contains it (the
// shortest, if several do), else a few lines around it. Null when the note
// has no pointer; the caller then picks a passage the usual way.
function passageFor(poem, note) {
  if (!note.show) return null;
  const wanted = plain(note.show);

  const holding = (poem.excerpts || []).filter((excerpt) => plain(excerpt.text).includes(wanted));
  if (holding.length > 0) {
    return holding.sort((a, b) => a.endLine - a.startLine - (b.endLine - b.startLine))[0];
  }

  const lines = String(poem.text || "").replace(/\r\n/g, "\n").split("\n");
  // The pointer may run over a line break, so look at each line with the next.
  const at = lines.findIndex((line, i) => plain(`${line} ${lines[i + 1] || ""}`).includes(wanted));
  if (at < 0) return null;

  let startLine = at;
  while (startLine > 0 && at - startLine < PASSAGE_LINES / 2 && lines[startLine - 1].trim()) startLine--;
  let endLine = at;
  while (
    endLine < lines.length - 1 &&
    endLine - startLine + 1 < PASSAGE_LINES &&
    lines[endLine + 1].trim()
  ) {
    endLine++;
  }
  return { startLine, endLine, text: lines.slice(startLine, endLine + 1).join("\n").trim() };
}

module.exports = {
  CLOSENESS_FLOOR,
  hasNotes,
  buildGist,
  closestNote,
  closenessOf,
  passageFor,
  plain,
};
