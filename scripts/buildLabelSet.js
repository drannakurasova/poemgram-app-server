// Builds data/labelSet.json — the hand-judged set that scoring changes get
// checked against.
//
// WHY THIS EXISTS: the original plan was to calibrate against Pairing.feedback,
// but that has 2 votes across 573 pairings. There is no signal there and there
// will not be for a long time, so every phase so far has shipped on anecdote and
// distribution statistics rather than on whether the pairings actually got
// better. This is the fix.
//
// WHAT IT CAPTURES, and why not the obvious thing: labelling one verdict per
// article ("was this pairing good?") is nearly useless for a ranker, because the
// moment scoring changes the matcher may pick a different poem and the verdict
// no longer applies to anything. So instead this records a judgement for each of
// the TOP CANDIDATES per article. That yields preference pairs — "for this
// article, poem A beats poem B" — which stay valid no matter how scoring is
// rewritten, and which any future phase can be scored against directly.
//
// Labels are `good` | `ok` | `bad` | null, edited by hand in the JSON. Existing
// labels are always preserved across rebuilds (matched on article + poem +
// excerpt lines), so re-running this after adding poems never destroys work.
//
// Usage: node scripts/buildLabelSet.js [articlesPerBucket]

require("dotenv").config();
require("../db");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");
require("../models/Poet.model");
const Pairing = require("../models/Pairing.model");
const { embed } = require("../utils/embeddings");
const {
  getPoemsWithExcerpts,
  rankPoemsByExcerpt,
  buildArticleText,
} = require("../utils/poemMatching");
const { analyzeThemes, articleIsGrave } = require("../utils/matchExplain");
const { computeSeverity } = require("../utils/stance");

const OUTPUT_PATH = path.join(__dirname, "..", "data", "labelSet.json");
const CANDIDATES_PER_ARTICLE = 5;
const DEFAULT_PER_BUCKET = 8;

const LIGHT_SECTIONS = new Set([
  "football","sport","lifestyle","food","fashion","games","travel",
  "tv-and-radio","music","film","artanddesign","stage","culture",
]);

// Deterministic ordering, so rebuilding the set doesn't reshuffle it and orphan
// the labels already recorded against it.
function stableOrder(id) {
  return crypto.createHash("sha1").update(String(id)).digest("hex");
}

function candidateKey(articleId, poemId, startLine, endLine) {
  return `${articleId}|${poemId}|${startLine}|${endLine}`;
}

// Carries forward every label already recorded, so hand-judging survives a
// rebuild. Keyed on the pairing's identity rather than its position, because
// positions move as soon as scoring changes.
function loadExistingLabels() {
  const labels = new Map();
  if (!fs.existsSync(OUTPUT_PATH)) return labels;
  try {
    const prior = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8"));
    for (const article of prior.articles || []) {
      for (const c of article.candidates || []) {
        if (c.label) {
          labels.set(
            candidateKey(article.articleId, c.poemId, c.startLine, c.endLine),
            c.label
          );
        }
      }
    }
  } catch (error) {
    console.warn(`Could not read existing labels: ${error.message}`);
  }
  return labels;
}

async function main() {
  const perBucket = Number(process.argv[2]) || DEFAULT_PER_BUCKET;
  const existing = loadExistingLabels();
  console.log(`carrying forward ${existing.size} existing label(s)`);

  const poems = await getPoemsWithExcerpts();
  const pairings = await Pairing.find().select(
    "articleId title content description section slug"
  );

  // Stratify so the set isn't all world news. The two axes that scoring
  // actually branches on are gravity and section lightness, so those are the
  // cells worth covering evenly — a set drawn purely at random would be almost
  // entirely serious-section articles and would never exercise the irony lane.
  const buckets = { graveSerious: [], graveLight: [], calmSerious: [], calmLight: [] };
  for (const p of pairings) {
    const text = buildArticleText(p);
    if (!text) continue;
    const grave = articleIsGrave(analyzeThemes(text), computeSeverity(text));
    const light = LIGHT_SECTIONS.has(p.section);
    const key = `${grave ? "grave" : "calm"}${light ? "Light" : "Serious"}`;
    buckets[key].push(p);
  }

  const chosen = [];
  for (const [name, list] of Object.entries(buckets)) {
    list.sort((a, b) => stableOrder(a.articleId).localeCompare(stableOrder(b.articleId)));
    const take = list.slice(0, perBucket);
    console.log(`  ${name}: ${take.length} of ${list.length} available`);
    chosen.push(...take);
  }

  const articles = [];
  for (const p of chosen) {
    const text = buildArticleText(p);
    let embedding;
    try {
      embedding = await embed(text);
    } catch (error) {
      console.error(`[skip] ${p.slug}: ${error.message}`);
      continue;
    }

    const ranked = rankPoemsByExcerpt(embedding, poems).slice(0, CANDIDATES_PER_ARTICLE);
    if (ranked.length < 2) continue; // nothing to express a preference between

    articles.push({
      articleId: p.articleId,
      slug: p.slug,
      title: p.title,
      section: p.section || null,
      // Snapshot so the worksheet reads standalone; scoring still resolves live
      // features from the DB at eval time.
      description: p.description || null,
      candidates: ranked.map((r) => ({
        poemId: String(r.poem._id),
        poemTitle: r.poem.title,
        poet: r.poem.poet
          ? `${r.poem.poet.firstName || ""} ${r.poem.poet.lastName || ""}`.trim()
          : null,
        startLine: r.excerpt.startLine,
        endLine: r.excerpt.endLine,
        excerpt: r.excerpt.text,
        cosine: Number(r.score.toFixed(3)),
        label:
          existing.get(candidateKey(p.articleId, String(r.poem._id), r.excerpt.startLine, r.excerpt.endLine)) ||
          null,
      })),
    });
    process.stdout.write(".");
  }
  process.stdout.write("\n");

  const payload = {
    generatedAt: new Date().toISOString(),
    labelValues: ["good", "ok", "bad"],
    howToLabel:
      "Set `label` on each candidate to good | ok | bad. Judge the EXCERPT against " +
      "the article, not the poem as a whole — the excerpt is what a reader sees. " +
      "Partial labelling is fine: scripts/evalLabeled.js scores whatever pairs exist. " +
      "Labels survive rebuilds.",
    articleCount: articles.length,
    candidateCount: articles.reduce((n, a) => n + a.candidates.length, 0),
    articles,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2));

  const labelled = articles.reduce(
    (n, a) => n + a.candidates.filter((c) => c.label).length, 0
  );
  console.log(
    `\nWrote ${OUTPUT_PATH}\n` +
      `  ${payload.articleCount} articles, ${payload.candidateCount} candidates\n` +
      `  ${labelled} already labelled, ${payload.candidateCount - labelled} to go`
  );

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
