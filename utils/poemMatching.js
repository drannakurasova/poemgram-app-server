// Pairs news articles with the most thematically-similar poem in the DB,
// using cached sentence embeddings + cosine similarity instead of the old
// "do any of these words appear in both texts" heuristic.
//
// Shared by news.routes.js (/news/news-in-poems) and index.routes.js
// (/poemgram), which both attach a `relatedPoem` to a list of articles.

const crypto = require("crypto");
const Poem = require("../models/Poem.model");
const Pairing = require("../models/Pairing.model");
const { embed, cosineSimilarity } = require("./embeddings");
const { fetchUnsplashImage } = require("./unsplash");
const { explainMatch, analyzeThemes, pairingInterest } = require("./matchExplain");

// How many top semantic candidates to consider for re-ranking, and how close
// (in cosine score) a candidate must be to the leader to be allowed to win.
// Embeddings find the right neighbourhood; the interest pass picks the poem
// within it that makes the *most interesting* pairing — a shared dramatic
// theme, or a delightful light-story/grand-poem mismatch — without ever
// overriding a clearly-stronger semantic match.
const RERANK_CANDIDATES = 5;
const RERANK_MARGIN = 0.05;

// Penalty subtracted from a candidate's interest for each time the poem has
// already been used elsewhere in the current batch. Spreads pairings across
// the corpus so one broadly-matching poem doesn't get picked over and over.
const DIVERSITY_PENALTY = 1.5;

// Among the top cosine candidates (within RERANK_MARGIN of the best score),
// prefer the one that yields the most interesting pairing for this article
// (see pairingInterest in matchExplain), minus a penalty for poems already
// used in this batch. `scored` must be sorted by score descending; `usage`
// maps poemId -> times already chosen. Returns { poem, score }.
function pickBestCandidate(articleText, section, scored, usage) {
  const articleThemes = analyzeThemes(articleText);
  const leaderScore = scored[0].score;

  const interestOf = (cand) =>
    pairingInterest(articleThemes, section, buildPoemText(cand.poem)) -
    DIVERSITY_PENALTY * (usage.get(String(cand.poem._id)) || 0);

  let chosen = scored[0];
  let chosenInterest = interestOf(scored[0]);

  for (let i = 1; i < scored.length; i++) {
    const cand = scored[i];
    if (cand.score < leaderScore - RERANK_MARGIN) break;
    const interest = interestOf(cand);
    if (interest > chosenInterest) {
      chosen = cand;
      chosenInterest = interest;
    }
  }
  return chosen;
}

// Below this similarity score, an article and a poem are considered
// thematically unrelated — we'd rather show "no related poem" than force a
// tenuous pairing just because it happened to score highest of a bad bunch.
// Calibrated against the 55-poem corpus + live news: clearly-related pairs
// score ~0.30+, tenuous-but-still-meaningful pairs land around 0.17-0.20,
// and genuinely unrelated pairs (niche finance, local sport fixtures, etc.)
// score 0.03-0.14 and should stay hidden.
const RELATED_POEM_THRESHOLD = 0.17;

function buildPoemText(poem) {
  return [poem.title, poem.text].filter(Boolean).join(". ");
}

function buildArticleText(article) {
  // Falls back to description when content is missing — e.g. Guardian video
  // or gallery items that have no bodyText.
  return [article.title, article.content || article.description]
    .filter(Boolean)
    .join(". ")
    .trim();
}

// Turns arbitrary text into a clean URL segment: strips accents, lowercases,
// and collapses anything non-alphanumeric into single hyphens.
function slugify(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // drop diacritics (García -> Garcia)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// Deterministic, human-readable slug for a pairing — stable across re-runs
// because the hash is derived from the (stable) articleId, so re-fetching the
// same article always maps to the same permalink.
function buildSlug(poem, articleId) {
  const poetName = poem.poet
    ? `${poem.poet.firstName || ""} ${poem.poet.lastName || ""}`
    : "";
  const base = slugify(`${poem.title}-by-${poetName}`) || "pairing";
  const hash = crypto
    .createHash("sha1")
    .update(String(articleId))
    .digest("hex")
    .slice(0, 6);
  return `${base}-${hash}`;
}

// Upserts the matched article<->poem pairing so it gets a permanent, shareable
// permalink. Deduped on articleId; best-effort (a persistence failure must not
// break the news response). Returns the saved Pairing, or null on failure.
async function savePairing(article, poem, score, whyMatch) {
  const articleId = article.article_id || article.link;
  if (!articleId) {
    return null; // nothing stable to key/dedupe on — skip persistence
  }

  try {
    // Use the article's own image when available; fall back to an Unsplash
    // photo keyed on the poem title + "poetry". fetchUnsplashImage returns
    // null if UNSPLASH_ACCESS_KEY isn't set, which is perfectly fine — the
    // pairing will simply use the og-default.png for social previews.
    const imageUrl =
      article.image_url ||
      (await fetchUnsplashImage(`${poem.title} poetry literature`));

    return await Pairing.findOneAndUpdate(
      { articleId },
      {
        articleId,
        slug: buildSlug(poem, articleId),
        title: article.title,
        description: article.description,
        content: article.content,
        link: article.link,
        imageUrl,
        source: article.source_id || article.source_name,
        pubDate: article.pubDate,
        poem: poem._id,
        matchScore: score,
        whyMatch,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    console.error("Could not persist pairing:", error.message);
    return null;
  }
}

// Loads every poem (with its cached embedding), generating and persisting an
// embedding for any poem that doesn't have one yet — e.g. poems created
// before this feature existed, or ones whose embedding generation failed at
// creation time. This makes the feature self-healing without a migration
// script: the first request after deploy "warms up" the cache.
async function getPoemsWithEmbeddings() {
  const poems = await Poem.find()
    .select("+embedding")
    .populate("poet", "firstName lastName");

  for (const poem of poems) {
    if (!Array.isArray(poem.embedding) || poem.embedding.length === 0) {
      try {
        poem.embedding = await embed(buildPoemText(poem));
        await poem.save();
      } catch (error) {
        console.error(
          `Could not generate embedding for poem ${poem._id}:`,
          error.message
        );
      }
    }
  }

  // Skip any poem we still couldn't embed (e.g. model failed to load) rather
  // than letting it silently match everything via cosineSimilarity's 0-guard.
  return poems.filter(
    (poem) => Array.isArray(poem.embedding) && poem.embedding.length > 0
  );
}

// Mutates `articles` in place, attaching:
//   - relatedPoem: { _id, title, text, poet } of the best match, or null
//   - matchScore:  the cosine-similarity score behind that match, or null
//   - slug / pairingId: identifiers of the persisted Pairing (so the client
//                  can build permalink + share URLs), or null if nothing
//                  matched / persistence was skipped
// Returns the same array for convenience.
async function attachRelatedPoems(articles) {
  const poems = await getPoemsWithEmbeddings();
  const poemsById = new Map(poems.map((p) => [String(p._id), p]));

  // Tracks how many times each poem has been chosen in THIS batch, so the
  // re-ranker can spread pairings across the corpus (see pickBestCandidate).
  const usage = new Map();
  const bump = (id) => usage.set(String(id), (usage.get(String(id)) || 0) + 1);

  // Attach a poem we already have loaded to an article and record the usage.
  const attach = (article, poem, score, whyMatch, slug, pairingId) => {
    article.relatedPoem = {
      _id: poem._id,
      title: poem.title,
      text: poem.text,
      poet: poem.poet,
    };
    article.matchScore = score;
    article.whyMatch = whyMatch;
    article.slug = slug;
    article.pairingId = pairingId;
    bump(poem._id);
  };

  for (const article of articles) {
    article.relatedPoem = null;
    article.matchScore = null;
    article.slug = null;
    article.pairingId = null;
    article.whyMatch = null;

    const articleId = article.article_id || article.link;

    // If this article already has a persisted pairing, reuse it verbatim. This
    // keeps shared permalinks stable forever (the poem + slug never change once
    // created) and keeps the live feed in sync with the share/detail pages —
    // even as the diversity logic might pick differently on a later run.
    if (articleId) {
      let existing = null;
      try {
        existing = await Pairing.findOne({ articleId }).select(
          "poem slug whyMatch matchScore"
        );
      } catch (error) {
        console.error("Could not look up pairing:", error.message);
      }
      const storedPoem = existing && poemsById.get(String(existing.poem));
      if (storedPoem) {
        attach(
          article,
          storedPoem,
          existing.matchScore ?? null,
          existing.whyMatch || null,
          existing.slug,
          existing._id
        );
        continue;
      }
    }

    const articleText = buildArticleText(article);
    if (!articleText || poems.length === 0) {
      continue;
    }

    let articleEmbedding;
    try {
      articleEmbedding = await embed(articleText);
    } catch (error) {
      console.error("Could not generate embedding for article:", error.message);
      continue;
    }

    // Rank every poem by semantic similarity, keep the candidates that clear
    // the threshold, then let the interest pass pick the best among the top few.
    const scored = poems
      .map((poem) => ({
        poem,
        score: cosineSimilarity(articleEmbedding, poem.embedding),
      }))
      .filter((s) => s.score >= RELATED_POEM_THRESHOLD)
      .sort((a, b) => b.score - a.score)
      .slice(0, RERANK_CANDIDATES);

    if (scored.length > 0) {
      const best = pickBestCandidate(articleText, article.section, scored, usage);
      const bestPoem = best.poem;
      const score = Number(best.score.toFixed(3));

      // Short, snappy "why this match" line — phrased by the kind of pairing
      // this is (parallel / heightened / ironic / …); see matchExplain.js.
      const poetRef = bestPoem.poet
        ? bestPoem.poet.lastName || bestPoem.poet.firstName || null
        : null;
      const whyMatch = explainMatch(articleText, buildPoemText(bestPoem), score, {
        poet: poetRef,
        poemTitle: bestPoem.title,
        section: article.section,
      });

      // Persist the pairing so it has a permanent, shareable permalink, and
      // hand the client the slug/id it needs to build links.
      const pairing = await savePairing(article, bestPoem, score, whyMatch);
      attach(
        article,
        bestPoem,
        score,
        whyMatch,
        pairing ? pairing.slug : null,
        pairing ? pairing._id : null
      );
    }
  }

  return articles;
}

module.exports = { attachRelatedPoems, buildPoemText, slugify, buildSlug };
