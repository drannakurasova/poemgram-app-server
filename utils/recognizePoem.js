// Decides whether a reader's typed lines ARE a poem already in the corpus.
//
// Powers the "suggest a better poem" flow: if the reader typed lines from a
// poem we already have, we recognise it and turn it into an upvotable reader
// pick; if not, it's a candidate for the maintainer to review.
//
// Why two signals: sentence embeddings measure *meaning*, not identity — two
// different grief poems can score highly against each other. So the embedding
// pass only NARROWS the search to the closest few poems; identity is then
// confirmed by literal text overlap. Erring toward "not recognised" is the
// safe default (a missed recognition just routes to review).

const { embed } = require("./embeddings");
const { getPoemsWithExcerpts, rankPoemsByExcerpt } = require("./poemMatching");

// How many top embedding candidates to run the text-overlap check against.
const SHORTLIST = 5;
// Minimum length of a normalised contiguous run of the reader's text that must
// appear verbatim in a candidate poem for it to count as the same poem. Long
// enough that a common phrase ("and the") can't trigger a false match.
const MIN_OVERLAP_CHARS = 24;

// Lowercase, drop punctuation, collapse whitespace — so "O, Wild West Wind!"
// and "o wild west wind" compare equal.
function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// True if a contiguous window of `needle` (>= MIN_OVERLAP_CHARS) appears in
// `haystack`. Both are expected already normalised.
function hasContiguousOverlap(needle, haystack) {
  if (needle.length < MIN_OVERLAP_CHARS) {
    // Reader typed very little — accept only if the whole thing appears.
    return needle.length > 0 && haystack.includes(needle);
  }
  // Slide a MIN_OVERLAP_CHARS window across the needle; any hit is enough.
  for (let i = 0; i + MIN_OVERLAP_CHARS <= needle.length; i++) {
    if (haystack.includes(needle.slice(i, i + MIN_OVERLAP_CHARS))) {
      return true;
    }
  }
  return false;
}

// Returns { poem } when the text is recognised as an existing corpus poem,
// otherwise null. `poem` is the full Mongoose doc (has title, text, poet).
async function recognizePoem(text) {
  const cleanNeedle = normalize(text);
  if (!cleanNeedle) return null;

  let queryEmbedding;
  try {
    queryEmbedding = await embed(text);
  } catch (error) {
    console.error("Could not embed suggestion text:", error.message);
    return null;
  }

  const poems = await getPoemsWithExcerpts();
  const shortlist = rankPoemsByExcerpt(queryEmbedding, poems).slice(0, SHORTLIST);

  for (const { poem } of shortlist) {
    if (hasContiguousOverlap(cleanNeedle, normalize(poem.text))) {
      return { poem };
    }
  }
  return null;
}

module.exports = { recognizePoem, normalize, hasContiguousOverlap };
