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
const { annotateForegrounding } = require("./foregrounding");
const { annotateStance, computeSeverity } = require("./stance");
const { annotateSourceDomains, analyzeDomains, domainUsage } = require("./sourceDomains");
const { filterExcluded } = require("./contentSafety");
const {
  CLOSENESS_FLOOR,
  hasNotes,
  buildGist,
  closestNote,
  closenessOf,
  passageFor,
} = require("./poemNotes");

// How many top semantic candidates to consider for re-ranking, and how close
// (in cosine score) a candidate must be to the leader to be allowed to win.
// Embeddings find the right neighbourhood; the interest pass picks the poem
// within it that makes the *most interesting* pairing — a shared dramatic
// theme, or a delightful light-story/grand-poem mismatch — without ever
// overriding a clearly-stronger semantic match.
const RERANK_CANDIDATES = 5;
// Raised from 0.05 on evidence from the hand-judged set (scripts/sweepMargin.js).
// At 0.05 the re-ranker saw a mean of 2.7 candidates and its picks were judged
// bad 26.7% of the time; at 0.12 it sees 4.6 and that falls to 17.9%. The trend
// is monotone across 0.05 / 0.08 / 0.12 and the ablation shows the re-ranker
// beats cosine ordering by ~9 points, so giving the component that works more
// room is the right direction.
//
// Two caveats kept deliberately. The sample is 31 articles, where one article is
// ~3 points, and widening also moved two winners onto unjudged candidates, so
// the true figure at 0.12 sits somewhere in 16.7-23.3% — better than 0.05 under
// every reading, but less precisely than one number suggests. And nothing
// changes above 0.12 because RERANK_CANDIDATES caps the pool at 5, so this is
// effectively "consider every candidate", not a finely-tuned threshold.
const RERANK_MARGIN = 0.12;

// Bumped by each phase that adds an excerpt-level feature (foregrounding,
// stance, source domains) computed from text alone. getPoemsWithExcerpts
// compares this against each poem's stored Poem.featuresVersion to decide
// whether that poem's excerpts need their features recomputed — a cheap,
// no-embed pass, independent of the (expensive) embedding-generation check.
//   1 — foregrounding (see utils/foregrounding.js)
//   2 — stance / VAD (see utils/stance.js)
//   3 — source domains (see utils/sourceDomains.js)
// Bump this after regenerating data/wordStats.json or data/vadNorms.json too:
// both features are measured against those tables, so a rebuilt baseline
// invalidates stored scores.
const FEATURES_VERSION = 3;

// How far below a poem's best-matching excerpt another excerpt of the same
// poem may score and still be considered for quoting. Within this band the
// excerpts match the article about equally well, so the tie is broken on
// foregrounding — which stanza actually reads like poetry — instead of on
// cosine noise. See rankPoemsByExcerpt.
const EXCERPT_FOREGROUNDING_BAND = 0.04;

// Penalty subtracted from a candidate's interest for each recent use of the
// poem (see REST_HALF_LIFE_DAYS). Spreads pairings across the corpus so one
// broadly-matching poem doesn't get picked over and over.
const DIVERSITY_PENALTY = 1.5;

// How long a poem "rests" after being shown. A use counts in full on the day,
// half after this many days, a quarter after twice as many, and so on, so a
// strong match can still win but a tired poem gives way to a close second.
//
// Chosen by replaying all 2,146 live stories up to 27 Dec 2026 against the
// corrected 99-poem corpus. Last 60 days, no memory vs 14 days: the top 10 poems
// fall from 51% of pairings to 29%, a 29-story feed goes from 20.7 different
// poems to 24.7, and mean cosine only from 0.248 to 0.244. Longer half-lives
// gained little more. Worth re-checking when the corpus grows.
const REST_HALF_LIFE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

// Among the top cosine candidates (within RERANK_MARGIN of the best score),
// prefer the one that yields the most interesting pairing for this article
// (see pairingInterest in matchExplain), minus a penalty for poems used
// recently. `scored` must be sorted by score descending; `usage`
// maps poemId -> recent uses, faded by age (see recentUsage). Returns { poem, excerpt, score }.
//
// Everything derived from the article is computed once up front, since only the
// candidates vary inside the loop below.
//
// `articleSeverity` is the article's share of strongly-negative words. It is
// deliberately NOT the article's mean valence: measured across 525 stored
// articles the mean is uselessly compressed (bottom decile 5.01, i.e. neutral),
// because news prose dilutes its own horror with ordinary vocabulary. Presence
// of grim words survives that dilution where an average does not — see
// computeSeverity in utils/stance.js.
// `options`: { usage, without, margin }. `margin` overrides RERANK_MARGIN for
// calibration sweeps (scripts/sweepMargin.js) — it decides how far below the
// cosine leader a candidate may sit and still be re-rankable, and is the single
// most sensitive constant in the objective.
function rankCandidatesByInterest(articleText, section, scored, options = {}) {
  const { usage = new Map(), without = [], margin = RERANK_MARGIN } = options;
  const articleThemes = analyzeThemes(articleText);
  const articleSeverity = computeSeverity(articleText);
  const articleDomains = analyzeDomains(articleText);
  const articleDomainUsage = domainUsage(articleText);
  const leaderScore = scored[0].score;

  const interestOf = (cand) =>
    pairingInterest(articleThemes, section, buildExcerptText(cand.poem, cand.excerpt), {
      excerptStance: cand.excerpt.stance,
      excerptDomains: cand.excerpt.sourceDomains,
      articleSeverity,
      articleDomains,
      articleDomainUsage,
      without,
    }) - DIVERSITY_PENALTY * (usage.get(String(cand.poem._id)) || 0);

  // Candidates close enough to the leader to be eligible, ordered by how
  // interesting a pairing each makes. Array.sort is stable, so candidates that
  // tie on interest keep their cosine order and the stronger semantic match
  // wins the tie — the same outcome the previous strict-greater-than loop gave.
  return scored
    .filter((cand) => cand.score >= leaderScore - margin)
    .map((cand) => ({ ...cand, interest: interestOf(cand) }))
    .sort((a, b) => b.interest - a.interest);
}

// The winner of that ranking. Split from rankCandidatesByInterest so the
// evaluation harness can see the full ordering — scripts/evalLabeled.js scores
// every pair, not just the top pick — without reimplementing the objective and
// drifting away from what actually runs in production.
function pickBestCandidate(articleText, section, scored, usage) {
  return rankCandidatesByInterest(articleText, section, scored, { usage })[0];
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

function buildExcerptText(poem, excerpt) {
  return [poem.title, excerpt.text].filter(Boolean).join(". ");
}

// --- Excerpt windowing -----------------------------------------------------
//
// Splits a poem into candidate excerpts so matching can find the single most
// resonant slice instead of averaging relevance across the whole poem. A
// short poem is kept whole (nothing to gain from fragmenting it); a longer
// one is split into its natural stanzas (blank-line-separated blocks), with
// tiny consecutive stanzas merged forward so no excerpt is too thin to embed
// meaningfully, and any block that's still too long swept with a sliding
// line-window rather than left as one oversized, diluted excerpt.

// A poem at or under this many lines is used whole — fragmenting it further
// wouldn't sharpen the match, just add embedding overhead.
const WHOLE_POEM_LINE_THRESHOLD = 12;
// Stanzas/blocks are merged forward until they reach this many lines, so an
// excerpt always has enough text for the embedding model to represent well.
const MIN_EXCERPT_LINES = 4;
// A merged block longer than this gets swept with a sliding window instead
// of being embedded as one (still-diluted) chunk.
const MAX_BLOCK_LINES = 12;
const WINDOW_SIZE = 8;
const WINDOW_STRIDE = 4;
// Caps excerpts per poem so a long, choppy-stanza poem can't rack up many
// independent "chances" against an article and out-score better-fitting
// poems purely by having more excerpts to take the max over.
const MAX_EXCERPTS_PER_POEM = 12;

// Groups line indices into stanzas: maximal runs of non-blank lines,
// separated by one or more blank lines. Returns [{ startLine, endLine }],
// both inclusive, 0-indexed into `lines`.
function splitIntoStanzas(lines) {
  const stanzas = [];
  let start = null;
  for (let i = 0; i < lines.length; i++) {
    const isBlank = lines[i].trim() === "";
    if (!isBlank) {
      if (start === null) start = i;
    } else if (start !== null) {
      stanzas.push({ startLine: start, endLine: i - 1 });
      start = null;
    }
  }
  if (start !== null) stanzas.push({ startLine: start, endLine: lines.length - 1 });
  return stanzas;
}

// Merges consecutive stanzas forward until each block reaches
// MIN_EXCERPT_LINES. Any trailing block still under that size gets folded
// into the previous one rather than left as a too-thin final excerpt.
function mergeStanzas(stanzas, minLines) {
  const blocks = [];
  let current = null;
  for (const stanza of stanzas) {
    current = current
      ? { startLine: current.startLine, endLine: stanza.endLine }
      : { startLine: stanza.startLine, endLine: stanza.endLine };
    if (current.endLine - current.startLine + 1 >= minLines) {
      blocks.push(current);
      current = null;
    }
  }
  if (current) {
    if (blocks.length > 0) {
      blocks[blocks.length - 1].endLine = current.endLine;
    } else {
      blocks.push(current);
    }
  }
  return blocks;
}

// Sweeps a block with a sliding line-window when it's longer than
// MAX_BLOCK_LINES, pulling the final window back to end exactly at the
// block's last line instead of leaving a dangling short remainder.
function windowBlock(block) {
  const blockLines = block.endLine - block.startLine + 1;
  if (blockLines <= MAX_BLOCK_LINES) return [block];

  const windows = [];
  let start = block.startLine;
  while (start <= block.endLine) {
    let end = Math.min(start + WINDOW_SIZE - 1, block.endLine);
    const remainder = block.endLine - end;
    if (remainder > 0 && remainder < MIN_EXCERPT_LINES) {
      end = block.endLine;
    }
    windows.push({ startLine: start, endLine: end });
    if (end >= block.endLine) break;
    start += WINDOW_STRIDE;
  }
  return windows;
}

// Applies every text-derived excerpt feature, in one place.
//
// THE single definition of "what features an excerpt carries", deliberately
// shared by both paths that can produce one: buildPoemExcerpts for a new poem,
// and the refresh branch in getPoemsWithExcerpts for a poem whose stored
// features are stale. Those two paths drifting apart is the failure this
// guards against — a poem would then carry different features depending on
// which route it happened to take, and matching would be quietly
// inconsistent across the corpus.
//
// Every feature here is a pure function of excerpt text — no embed() call —
// which is exactly what lets stored excerpts be re-scored in place without
// regenerating their (expensive) vectors. Keep it that way: anything needing
// an embedding belongs in the generation path, not here.
//
// Foregrounding runs first because it scores each excerpt relative to the
// others in the same poem, so it needs the whole set; stance and source
// domains are per-excerpt and simply layer on top.
function annotateFeatures(excerpts) {
  return annotateSourceDomains(annotateStance(annotateForegrounding(excerpts)));
}

// Returns [{ startLine, endLine, text, foregrounding, stance }] candidate
// excerpts for a poem, per the windowing strategy described above. Pure/no
// embedding calls, so it's independently testable and loggable.
function buildPoemExcerpts(poem) {
  const normalized = String(poem.text || "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const nonBlankCount = lines.filter((line) => line.trim() !== "").length;

  if (nonBlankCount === 0) return [];

  if (nonBlankCount <= WHOLE_POEM_LINE_THRESHOLD) {
    // A whole-poem excerpt has nothing to be compared against, so its
    // foregrounding score is only ever used as a constant — but annotate it
    // anyway so every excerpt in the DB carries the same shape. (Stance is
    // unaffected by this: it's absolute, not relative to sibling excerpts.)
    return annotateFeatures([
      {
        startLine: 0,
        endLine: lines.length - 1,
        text: normalized.trim(),
      },
    ]);
  }

  const stanzas = splitIntoStanzas(lines);
  const blocks = mergeStanzas(stanzas, MIN_EXCERPT_LINES);
  let windows = blocks.flatMap(windowBlock);

  // Cap by sampling evenly across the poem rather than truncating from the
  // front — a plain slice would silently drop the entire back half of a
  // very long poem (e.g. a 160-line poem produces 30+ windows) from ever
  // being matchable.
  if (windows.length > MAX_EXCERPTS_PER_POEM) {
    const step = (windows.length - 1) / (MAX_EXCERPTS_PER_POEM - 1);
    const indices = new Set(
      Array.from({ length: MAX_EXCERPTS_PER_POEM }, (_, i) => Math.round(i * step))
    );
    windows = windows.filter((_, i) => indices.has(i));
  }

  return annotateFeatures(
    windows.map(({ startLine, endLine }) => ({
      startLine,
      endLine,
      text: lines.slice(startLine, endLine + 1).join("\n").trim(),
    }))
  );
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
async function savePairing(article, poem, excerpt, score, whyMatch, closeness) {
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
        section: article.section,
        pubDate: article.pubDate,
        poem: poem._id,
        excerpt: {
          text: excerpt.text,
          startLine: excerpt.startLine,
          endLine: excerpt.endLine,
        },
        matchScore: score,
        whyMatch,
        ...(Number.isFinite(closeness) && { closeness }),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    console.error("Could not persist pairing:", error.message);
    return null;
  }
}

// Loads every poem with its cached excerpts (each with its own embedding),
// generating and persisting excerpts for any poem that doesn't have them yet
// — e.g. poems created before this feature existed, or ones whose embedding
// generation failed at creation time. This makes the feature self-healing
// without a migration script: the first request after deploy "warms up" the
// cache. One embed() call per excerpt, sequential — fine at this corpus
// scale, and only ever run once per poem.
async function getPoemsWithExcerpts() {
  const poems = await Poem.find()
    .select("+excerpts +notes +noteAverage +passageAverage")
    .populate("poet", "firstName lastName");

  for (const poem of poems) {
    if (!Array.isArray(poem.excerpts) || poem.excerpts.length === 0) {
      const candidates = buildPoemExcerpts(poem);
      const embedded = [];
      for (const excerpt of candidates) {
        try {
          embedded.push({
            ...excerpt,
            embedding: await embed(buildExcerptText(poem, excerpt)),
          });
        } catch (error) {
          console.error(
            `Could not generate embedding for an excerpt of poem ${poem._id}:`,
            error.message
          );
        }
      }
      if (embedded.length > 0) {
        poem.excerpts = embedded;
        poem.featuresVersion = FEATURES_VERSION;
        try {
          await poem.save();
        } catch (error) {
          console.error(`Could not save excerpts for poem ${poem._id}:`, error.message);
        }
      }
    } else if ((poem.featuresVersion || 0) < FEATURES_VERSION) {
      // Excerpts and their embeddings are fine — only the text-derived
      // features are stale (a new feature landed, or wordStats.json /
      // vadNorms.json was rebuilt). Recompute those in place and keep the
      // existing vectors: embedding is the expensive step and none of its
      // inputs changed.
      const refreshed = annotateFeatures(
        poem.excerpts.map((excerpt) => ({
          startLine: excerpt.startLine,
          endLine: excerpt.endLine,
          text: excerpt.text,
        }))
      );
      // Spread the recomputed excerpt wholesale rather than copying named
      // fields across. The named-field version silently skipped any feature
      // added later — the exact bug that would leave stance unset on every
      // pre-existing poem — whereas this picks up whatever annotateFeatures
      // now returns. `embedding` survives because it's on the stored excerpt
      // and absent from the recomputed one; startLine/endLine/text are
      // overwritten with the identical values they were derived from.
      poem.excerpts = poem.excerpts.map((excerpt, index) => ({
        ...(typeof excerpt.toObject === "function" ? excerpt.toObject() : excerpt),
        ...(refreshed[index] || {}),
      }));
      poem.featuresVersion = FEATURES_VERSION;
      try {
        await poem.save();
      } catch (error) {
        console.error(
          `Could not refresh features for poem ${poem._id}:`,
          error.message
        );
      }
    }
  }

  // Keep only poems with at least one successfully-embedded excerpt, and
  // within each, only the excerpts that actually got a vector — rather than
  // letting a partial failure silently match everything via
  // cosineSimilarity's 0-guard.
  return poems
    .map((poem) => {
      poem.excerpts = (poem.excerpts || []).filter(
        (excerpt) => Array.isArray(excerpt.embedding) && excerpt.embedding.length > 0
      );
      return poem;
    })
    .filter((poem) => poem.excerpts.length > 0);
}

// Ranks every poem against an article embedding by its BEST-matching excerpt
// (not the whole poem), so one resonant stanza can win even if the rest of
// the poem is unrelated. Returns threshold-filtered {poem, excerpt, score}
// triples, strongest first.
//
// `score` is a POEM-level signal — how strongly this poem resonates with the
// article — and stays the best excerpt's cosine, so poem ranking is unaffected
// by anything below. The `excerpt` is chosen separately: among the excerpts
// that match nearly as well (within EXCERPT_FOREGROUNDING_BAND), the most
// foregrounded one is quoted. The two answer different questions — which poem
// belongs here, and which of its stanzas the reader should see.
function rankPoemsByExcerpt(articleEmbedding, poems) {
  return poems
    .map((poem) => {
      const scored = poem.excerpts.map((excerpt) => ({
        excerpt,
        score: cosineSimilarity(articleEmbedding, excerpt.embedding),
      }));

      let best = scored[0];
      for (const candidate of scored) {
        if (candidate.score > best.score) best = candidate;
      }

      // Legacy excerpts predate foregrounding and have no score; treating
      // those as 0 means the strict > below never displaces the cosine
      // leader, so a poem whose features haven't been refreshed behaves
      // exactly as it did before.
      const foregroundingOf = (candidate) => candidate.excerpt.foregrounding || 0;

      let chosen = best;
      for (const candidate of scored) {
        if (candidate.score < best.score - EXCERPT_FOREGROUNDING_BAND) continue;
        if (foregroundingOf(candidate) > foregroundingOf(chosen)) chosen = candidate;
      }

      return { poem, excerpt: chosen.excerpt, score: best.score };
    })
    .filter((s) => s.score >= RELATED_POEM_THRESHOLD)
    .sort((a, b) => b.score - a.score);
}

// --- Matching by notes -------------------------------------------------------
//
// Once poems have notes (see utils/poemNotes.js), a poem is chosen for what it is
// about rather than for its wording. The interest score above still has a small
// say, because it catches clashes of tone that the notes don't see.

// How far below the closest poem another may sit and still be chosen for its
// interest or because the closest one needs a rest. Without this limit the
// interest score overruled notes that fitted the story far better.
const NOTE_MARGIN = 0.08;
// Weight of the interest score, in closeness points.
const NOTE_INTEREST_WEIGHT = 0.05;
// Closeness taken off for each recent use of the poem (see recentUsage).
const NOTE_REST_WEIGHT = 0.05;
// Interest is only worked out for the closest few poems.
const NOTE_CANDIDATES = 15;
// "Show me another poem" may reach a little lower than the feed does.
const ALTERNATE_FLOOR = CLOSENESS_FLOOR - 0.04;

// Embedding is by far the slowest step, and on the live server's small CPU it
// holds up readers' requests. The feed is rebuilt every half hour from mostly the
// same stories, so each one's vectors are kept and only new stories cost anything.
const STORIES_KEPT = 200;
const storyVectors = new Map();

async function embedStory(article) {
  const gistText = buildGist(article);
  const fullText = buildArticleText(article);
  const key = `${gistText}\n${fullText}`;
  if (!storyVectors.has(key)) {
    const vectors = { gist: await embed(gistText), full: await embed(fullText) };
    storyVectors.set(key, vectors);
    // A Map keeps insertion order, so the first key is the oldest.
    if (storyVectors.size > STORIES_KEPT) storyVectors.delete(storyVectors.keys().next().value);
    return vectors;
  }
  return storyVectors.get(key);
}

function bestExcerpt(poem, embedding) {
  let best = null;
  for (const excerpt of poem.excerpts) {
    const score = cosineSimilarity(embedding, excerpt.embedding);
    if (!best || score > best.score) best = { excerpt, score };
  }
  return best;
}

// Every allowed poem that is close enough to the story, best first, as
// { poem, note, excerpt, score, closeness, value }. `story` is embedStory's result.
function rankByNotes(article, story, poems, options = {}) {
  const {
    usage = new Map(),
    floor = CLOSENESS_FLOOR,
    interestWeight = NOTE_INTEREST_WEIGHT,
    margin = NOTE_MARGIN,
  } = options;
  const articleText = buildArticleText(article);

  const close = filterExcluded(
    poems.filter((poem) => hasNotes(poem) && poem.excerpts?.length > 0).map((poem) => ({ poem })),
    articleText,
    article.section,
    (cand) => buildPoemText(cand.poem)
  )
    .map(({ poem }) => {
      const { note, similarity } = closestNote(poem, story.gist);
      const passage = bestExcerpt(poem, story.full);
      return {
        poem,
        note,
        passage,
        score: passage.score,
        closeness: closenessOf(poem, similarity, passage.score),
      };
    })
    .filter((cand) => cand.closeness >= floor)
    .sort((a, b) => b.closeness - a.closeness)
    .slice(0, NOTE_CANDIDATES)
    .map(({ passage, ...cand }) => {
      const pointed = passageFor(cand.poem, cand.note);
      if (!pointed) return { ...cand, excerpt: passage.excerpt };
      return { ...cand, excerpt: pointed.stance ? pointed : annotateFeatures([pointed])[0] };
    });
  if (close.length === 0) return [];

  const lead = close[0].closeness;
  const inReach = (cand) => cand.closeness >= lead - margin;
  return rankCandidatesByInterest(articleText, article.section, close, { margin: Infinity })
    .map((cand) => ({
      ...cand,
      value:
        cand.closeness +
        interestWeight * cand.interest -
        NOTE_REST_WEIGHT * (usage.get(String(cand.poem._id)) || 0),
    }))
    .sort(
      (a, b) =>
        inReach(b) - inReach(a) || (inReach(a) ? b.value - a.value : b.closeness - a.closeness)
    );
}

// The runners-up for an article: the next-best excerpt matches after the poem
// that actually won. Powers the "show me another poem" reroll — a read-only,
// on-demand view that never touches the persisted Pairing. `article` only
// needs {title, content, description}, which a Pairing document's snapshot
// fields satisfy directly, so this works for pairings of any vintage.
async function findAlternates(article, excludePoemId, count = 4) {
  const articleText = buildArticleText(article);
  if (!articleText) return [];

  const poems = await getPoemsWithExcerpts();

  if (poems.some(hasNotes)) {
    const others = poems.filter((poem) => String(poem._id) !== String(excludePoemId));
    return rankByNotes(article, await embedStory(article), others, {
      floor: ALTERNATE_FLOOR,
    }).slice(0, count);
  }

  const articleEmbedding = await embed(articleText);

  const ranked = rankPoemsByExcerpt(articleEmbedding, poems).filter(
    (s) => String(s.poem._id) !== String(excludePoemId)
  );

  // The reroll has to honour the same hard exclusions as the feed. Without this
  // a reader could simply click "show me another poem" past a gate the matcher
  // applied — the excluded pairing would be one tap away.
  return filterExcluded(
    ranked,
    articleText,
    article.section,
    (cand) => buildPoemText(cand.poem)
  ).slice(0, count);
}

// How much each poem has been used lately: poemId -> uses, each faded by age.
// Best-effort: if the lookup fails, matching carries on without the memory.
async function recentUsage(now = Date.now()) {
  const usage = new Map();
  try {
    // After six half-lives a use counts for under 2%, so older ones are skipped.
    const since = new Date(now - 6 * REST_HALF_LIFE_DAYS * DAY_MS);
    const recent = await Pairing.find({ createdAt: { $gte: since } })
      .select("poem createdAt")
      .lean();
    for (const { poem, createdAt } of recent) {
      const ageInDays = Math.max(0, now - createdAt.getTime()) / DAY_MS;
      const weight = Math.pow(0.5, ageInDays / REST_HALF_LIFE_DAYS);
      usage.set(String(poem), (usage.get(String(poem)) || 0) + weight);
    }
  } catch (error) {
    console.error("Could not load recent poem usage:", error.message);
  }
  return usage;
}

// Mutates `articles` in place, attaching:
//   - relatedPoem: { _id, title, text, excerpt, poet } of the best match, or
//                  null. `text` is the full poem (kept for a "read full
//                  poem" link); `excerpt` is the { text, startLine, endLine }
//                  slice that actually won the match.
//   - matchScore:  the cosine-similarity score behind that match, or null
//   - closeness:   how well the poem's notes fit the story, or null without notes
//   - slug / pairingId: identifiers of the persisted Pairing (so the client
//                  can build permalink + share URLs), or null if nothing
//                  matched / persistence was skipped
//   - feedback:    { up, down } vote counts from the persisted Pairing (so
//                  feed cards can show/collect votes without a second
//                  request), defaulting to { up: 0, down: 0 }
// Returns the same array for convenience.
async function attachRelatedPoems(articles) {
  const poems = await getPoemsWithExcerpts();
  const poemsById = new Map(poems.map((p) => [String(p._id), p]));

  // Starts from what readers have seen lately, then counts each new pairing made
  // in this batch, so the re-ranker can spread pairings across the corpus.
  const usage = await recentUsage();
  const bump = (id) => usage.set(String(id), (usage.get(String(id)) || 0) + 1);

  // Attach a poem we already have loaded to an article.
  // `excerpt` may be null for a legacy pairing persisted before excerpt-level
  // matching existed — the client falls back to showing the full poem then.
  const attach = (article, poem, excerpt, score, whyMatch, slug, pairingId, feedback, closeness) => {
    article.relatedPoem = {
      _id: poem._id,
      title: poem.title,
      text: poem.text,
      // Only what the page shows: a fresh excerpt also carries its embedding.
      excerpt: excerpt
        ? { text: excerpt.text, startLine: excerpt.startLine, endLine: excerpt.endLine }
        : null,
      poet: poem.poet,
    };
    article.matchScore = score;
    article.whyMatch = whyMatch;
    article.slug = slug;
    article.pairingId = pairingId;
    article.feedback = feedback || { up: 0, down: 0 };
    article.closeness = closeness ?? null;
  };

  const useNotes = poems.some(hasNotes);

  let batchIndex = 0;

  for (const article of articles) {
    article.relatedPoem = null;
    article.matchScore = null;
    article.slug = null;
    article.pairingId = null;
    article.whyMatch = null;
    article.feedback = null;
    article.closeness = null;

    const articleId = article.article_id || article.link;

    // If this article already has a persisted pairing, reuse it verbatim. This
    // keeps shared permalinks stable forever (the poem + slug never change once
    // created) and keeps the live feed in sync with the share/detail pages —
    // even as the diversity logic might pick differently on a later run.
    if (articleId) {
      let existing = null;
      try {
        existing = await Pairing.findOne({ articleId }).select(
          "poem excerpt slug whyMatch matchScore feedback closeness"
        );
      } catch (error) {
        console.error("Could not look up pairing:", error.message);
      }
      const storedPoem = existing && poemsById.get(String(existing.poem));
      if (storedPoem) {
        // Pairings made before poems had notes carry no closeness, but the feed
        // still has to be able to place them (see utils/feedOrder.js). Worked out
        // once, then stored with the pairing.
        let closeness = existing.closeness;
        if (!Number.isFinite(closeness) && hasNotes(storedPoem)) {
          try {
            const story = await embedStory(article);
            closeness = closenessOf(
              storedPoem,
              closestNote(storedPoem, story.gist).similarity,
              bestExcerpt(storedPoem, story.full).score
            );
            await Pairing.updateOne(
              { _id: existing._id },
              { $set: { closeness } },
              { timestamps: false }
            );
          } catch (error) {
            console.error("Could not place an earlier pairing:", error.message);
          }
        }
        attach(
          article,
          storedPoem,
          existing.excerpt?.text ? existing.excerpt : null,
          existing.matchScore ?? null,
          existing.whyMatch || null,
          existing.slug,
          existing._id,
          existing.feedback,
          closeness
        );
        batchIndex++;
        continue;
      }
    }

    const articleText = buildArticleText(article);
    if (!articleText || poems.length === 0) {
      continue;
    }

    if (useNotes) {
      let best;
      try {
        best = rankByNotes(article, await embedStory(article), poems, { usage })[0];
      } catch (error) {
        console.error("Could not match article by notes:", error.message);
        continue;
      }
      if (best) {
        const { poem, excerpt, note } = best;
        const score = Number(best.score.toFixed(3));
        const closeness = Number(best.closeness.toFixed(3));
        const pairing = await savePairing(article, poem, excerpt, score, note.line, closeness);
        attach(
          article,
          poem,
          excerpt,
          score,
          note.line,
          pairing ? pairing.slug : null,
          pairing ? pairing._id : null,
          pairing ? pairing.feedback : null,
          closeness
        );
        bump(poem._id);
      }
      batchIndex++;
      continue;
    }

    let articleEmbedding;
    try {
      articleEmbedding = await embed(articleText);
    } catch (error) {
      console.error("Could not generate embedding for article:", error.message);
      continue;
    }

    // Rank every poem, keep the candidates that clear the threshold, then
    // let the interest pass pick the best among the top few.
    //
    // Hard exclusions are applied BEFORE the cut to RERANK_CANDIDATES, so an
    // excluded poem gives up its slot instead of occupying one and shrinking
    // the pool the re-ranker gets to choose from.
    const scored = filterExcluded(
      rankPoemsByExcerpt(articleEmbedding, poems),
      articleText,
      article.section,
      (cand) => buildPoemText(cand.poem)
    ).slice(0, RERANK_CANDIDATES);

    if (scored.length > 0) {
      // Article-side signals (severity, source domains) are derived inside
      // pickBestCandidate at request time rather than stored: the Pairing
      // already snapshots title/content/description, so they are recoverable
      // from those, and persisting them would only be denormalisation that can
      // fall out of sync with the lexicons.
      const best = pickBestCandidate(articleText, article.section, scored, usage);
      const bestPoem = best.poem;
      const bestExcerpt = best.excerpt;
      const score = Number(best.score.toFixed(3));

      // Short, snappy "why this match" line — phrased by the kind of pairing
      // this is (parallel / heightened / ironic / …); see matchExplain.js.
      // Analyzed on the winning excerpt, not the whole poem, so the "why"
      // reflects exactly the text the reader is shown.
      const poetRef = bestPoem.poet
        ? bestPoem.poet.lastName || bestPoem.poet.firstName || null
        : null;
      const whyMatch = explainMatch(
        articleText,
        buildExcerptText(bestPoem, bestExcerpt),
        score,
        {
          poet: poetRef,
          poemTitle: bestPoem.title,
          section: article.section,
          batchIndex,
        }
      );

      // Persist the pairing so it has a permanent, shareable permalink, and
      // hand the client the slug/id it needs to build links.
      const pairing = await savePairing(article, bestPoem, bestExcerpt, score, whyMatch);
      attach(
        article,
        bestPoem,
        bestExcerpt,
        score,
        whyMatch,
        pairing ? pairing.slug : null,
        pairing ? pairing._id : null,
        pairing ? pairing.feedback : null
      );
      // Reused pairings aren't counted here: recentUsage already includes them.
      bump(bestPoem._id);
    }

    batchIndex++;
  }

  return articles;
}

module.exports = {
  attachRelatedPoems,
  findAlternates,
  getPoemsWithExcerpts,
  rankPoemsByExcerpt,
  rankCandidatesByInterest,
  rankByNotes,
  embedStory,
  buildPoemText,
  buildPoemExcerpts,
  buildExcerptText,
  buildArticleText,
  slugify,
  buildSlug,
};
