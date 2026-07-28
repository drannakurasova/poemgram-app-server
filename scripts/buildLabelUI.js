// Builds labelUI.html — a standalone page for judging data/labelSet.json by
// hand, instead of editing 148 entries of raw JSON.
//
// Generated rather than hand-written so it can be rebuilt whenever the label set
// is: re-run scripts/buildLabelSet.js, re-run this, and the page carries the new
// candidates with every existing judgement intact.
//
// The output is a single self-contained file with the data inlined — no server,
// no network, no dependencies. Open it in a browser, judge, then hit Download
// and replace data/labelSet.json with the result. Progress is also kept in
// localStorage, so closing the tab mid-pass loses nothing.
//
// Usage: node scripts/buildLabelUI.js [outputPath]

const fs = require("fs");
const path = require("path");

const TEMPLATE_PATH = path.join(__dirname, "labelUI.template.html");
const LABEL_SET_PATH = path.join(__dirname, "..", "data", "labelSet.json");
const DEFAULT_OUTPUT = path.join(__dirname, "..", "labelUI.html");
const PLACEHOLDER = "/*__LABEL_DATA__*/null";

// LINE SEPARATOR and PARAGRAPH SEPARATOR are legal inside a JSON string but are
// line terminators in JavaScript source, so inlining them raw would break the
// generated page.
//
// Built from char codes rather than written literally or as \u escapes, because
// both of those forms put the actual characters into THIS file and break it —
// which is exactly how the hazard announced itself while writing this.
const LINE_SEP = String.fromCharCode(0x2028);
const PARA_SEP = String.fromCharCode(0x2029);
const JS_LINE_SEPARATORS = new RegExp("[" + LINE_SEP + PARA_SEP + "]", "g");

function inlineSafely(value) {
  return (
    JSON.stringify(value)
      // `</script>` inside the data would close the surrounding tag early.
      .replace(/</g, "\\u003c")
      .replace(JS_LINE_SEPARATORS, (ch) =>
        ch === LINE_SEP ? "\\u2028" : "\\u2029"
      )
  );
}

function main() {
  const outputPath = process.argv[2] || DEFAULT_OUTPUT;

  for (const [label, p] of [["Template", TEMPLATE_PATH], ["Label set", LABEL_SET_PATH]]) {
    if (!fs.existsSync(p)) {
      throw new Error(`${label} not found at ${p}`);
    }
  }

  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");
  if (!template.includes(PLACEHOLDER)) {
    throw new Error(`Template is missing its ${PLACEHOLDER} placeholder`);
  }

  const labelSet = JSON.parse(fs.readFileSync(LABEL_SET_PATH, "utf8"));
  fs.writeFileSync(outputPath, template.replace(PLACEHOLDER, inlineSafely(labelSet)));

  const labelled = labelSet.articles.reduce(
    (n, a) => n + a.candidates.filter((c) => c.label).length, 0
  );
  const size = (fs.statSync(outputPath).size / 1024).toFixed(0);
  console.log(
    `Wrote ${outputPath}  (${size} KB)\n` +
      `  ${labelSet.articleCount} articles, ${labelSet.candidateCount} candidates\n` +
      `  ${labelled} already judged\n` +
      `  Open it in a browser, judge, then Download over data/labelSet.json`
  );
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
