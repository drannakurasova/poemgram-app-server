// The tokeniser and light stemmer shared by every lexicon-matching module.
//
// Extracted from matchExplain.js so utils/sourceDomains.js can use the exact
// same word-splitting without importing matchExplain (which imports it back —
// a cycle). This sharing is not incidental: the literal/figurative test in
// sourceDomains decides whether a domain is a text's SUBJECT by comparing
// domain hits against theme hits. If the two lexicons tokenised differently,
// that comparison would be measuring the tokeniser as much as the text.
//
// Note that utils/foregrounding.js deliberately keeps its OWN tokeniser: it
// preserves intra-word apostrophes ("o'er", "'tis") because poetic elisions
// are marked vocabulary that should count toward foregrounding. That divergence
// is intentional and documented there.

// Strips the commonest English inflections. Deliberately crude — it only has to
// collapse "armies"/"army" and "burning"/"burned"/"burns" onto a shared key, and
// the lexicons are written to match what it produces.
function stem(word) {
  let w = word.toLowerCase();
  if (w.length <= 4) return w;
  w = w.replace(/ies$/, "y").replace(/(ing|edly|edness|ed|ly|es|s)$/, "");
  return w;
}

function tokenize(text) {
  return String(text || "").toLowerCase().match(/[a-z]{3,}/g) || [];
}

module.exports = { stem, tokenize };
