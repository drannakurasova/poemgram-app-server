// Builds data/vadNorms.json — the valence/arousal/dominance table that
// utils/stance.js uses to judge the emotional stance of a text.
//
// Source: Warriner, A. B., Kuperman, V., & Brysbaert, M. (2013). "Norms of
// valence, arousal, and dominance for 13,915 English lemmas." Behavior
// Research Methods, 45, 1191-1207. doi:10.3758/s13428-012-0314-x
//
// The raw supplementary file (BRM-emot-submit.csv, ~3.7 MB, 65 columns) is
// NOT checked into this repo — only the trimmed 3-column output is. Download
// it from the paper's supplementary material:
//
//   https://static-content.springer.com/esm/art%3A10.3758%2Fs13428-012-0314-x/MediaObjects/13428_2012_314_MOESM1_ESM.zip
//
// unzip it, and pass the CSV path as an argument (or drop it at the default
// path below).
//
// Of the 63 rating columns we keep exactly three — the `.Sum` means, which
// aggregate across every rater subgroup. The rest split the same ratings by
// rater gender / age / education, which we have no use for.
//
// Usage: node scripts/buildStanceLexicon.js [path/to/BRM-emot-submit.csv]

const fs = require("fs");
const path = require("path");

const DEFAULT_INPUT = path.join(__dirname, "..", "data", "raw", "BRM-emot-submit.csv");
const OUTPUT_PATH = path.join(__dirname, "..", "data", "vadNorms.json");

// Column headers we pull out of the CSV, resolved by name rather than by
// position so a differently-ordered re-release doesn't silently shift the
// data by one column.
const COLUMNS = {
  word: "Word",
  valence: "V.Mean.Sum",
  arousal: "A.Mean.Sum",
  dominance: "D.Mean.Sum",
};

// The published ratings are 1-9 with 5 as neutral, and we keep them on that
// native scale — it's the unit every paper using these norms reports in, so a
// stored 2.23 stays checkable against the source table.
const SCALE = { min: 1, max: 9, neutral: 5 };

function main() {
  const inputPath = process.argv[2] || DEFAULT_INPUT;
  if (!fs.existsSync(inputPath)) {
    throw new Error(
      `Raw norms not found at ${inputPath}\n` +
        "Download the supplementary zip (see the header of this file), unzip " +
        "it, and pass the CSV path as an argument."
    );
  }

  const lines = fs.readFileSync(inputPath, "utf8").trim().split(/\r?\n/);
  const header = lines[0].split(",");

  // The file has no quoted fields (verified: zero `"` characters, a uniform 65
  // fields per row), so a plain split is safe here and avoids a CSV dependency.
  const index = {};
  for (const [key, name] of Object.entries(COLUMNS)) {
    index[key] = header.indexOf(name);
    if (index[key] === -1) {
      throw new Error(`Expected column "${name}" not found in ${inputPath}`);
    }
  }

  const norms = Object.create(null);
  let skippedMultiWord = 0;
  let skippedInvalid = 0;
  const collisions = [];

  for (let i = 1; i < lines.length; i++) {
    const fields = lines[i].split(",");
    const raw = (fields[index.word] || "").trim();
    if (!raw) continue;

    // ~600 entries are multi-word phrases ("aircraft carrier", "breaking and
    // entering"). The lookup in utils/stance.js is per-token, so a phrase key
    // could never be hit — dropping them keeps the file honest about what is
    // actually reachable rather than padding the lemma count.
    if (/\s/.test(raw)) {
      skippedMultiWord++;
      continue;
    }

    const word = raw.toLowerCase();
    const valence = Number(fields[index.valence]);
    const arousal = Number(fields[index.arousal]);
    const dominance = Number(fields[index.dominance]);

    if (![valence, arousal, dominance].every(Number.isFinite)) {
      skippedInvalid++;
      continue;
    }

    // A handful of entries are capitalised brand/acronym rows ("AIDS",
    // "Adidas"). Lowercasing them to match tokenised text can collide with a
    // separate common-noun row; averaging is the neutral resolution, and the
    // collisions are logged so a surprising stance score can be traced back.
    if (norms[word]) {
      collisions.push(word);
      norms[word] = [
        Number(((norms[word][0] + valence) / 2).toFixed(2)),
        Number(((norms[word][1] + arousal) / 2).toFixed(2)),
        Number(((norms[word][2] + dominance) / 2).toFixed(2)),
      ];
      continue;
    }

    norms[word] = [valence, arousal, dominance];
  }

  const keys = Object.keys(norms).sort();

  // Written one lemma per line rather than as a single compact blob: the file
  // is reference data that essentially never changes, so the value of being
  // greppable ("why did this excerpt score 7.2?" -> grep the lemma) beats the
  // handful of bytes saved.
  const body = keys
    .map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(norms[key])}`)
    .join(",\n");

  const output =
    "{\n" +
    `  "generatedAt": ${JSON.stringify(new Date().toISOString())},\n` +
    `  "source": "Warriner, Kuperman & Brysbaert (2013), Behavior Research Methods 45:1191-1207",\n` +
    `  "scale": ${JSON.stringify(SCALE)},\n` +
    `  "lemmaCount": ${keys.length},\n` +
    `  "norms": {\n${body}\n  }\n}\n`;

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, output);

  console.log(
    `Wrote ${OUTPUT_PATH}\n` +
      `  ${keys.length} single-word lemmas kept\n` +
      `  ${skippedMultiWord} multi-word phrases skipped\n` +
      `  ${skippedInvalid} rows skipped for unparseable ratings\n` +
      `  ${collisions.length} case collisions averaged` +
      (collisions.length ? ` (${collisions.slice(0, 10).join(", ")})` : "")
  );
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
