// Server-side cache for the news↔poem feed.
//
// Previously every hit on /api/poemgram or /api/news/news-in-poems re-fetched
// the news source AND re-ran the embedding pipeline live (attachRelatedPoems),
// which was slow (~800ms+) and burned through the free-tier API quota on
// every page view, even from the same visitor refreshing twice in a row.
//
// Now the feed is fetched + matched once on a timer, and every request just
// reads the in-memory cache — instant, and the news API only sees one request
// per REFRESH_INTERVAL_MS regardless of traffic.
//
// News source: The Guardian Open Platform (https://open-platform.theguardian.com).
// Switched from NewsData.io because NewsData's free tier gates the full
// article `content` field behind a paywall (it just returns the literal
// string "ONLY AVAILABLE IN PAID PLANS" instead) — that garbage text was
// getting embedded for matching AND shown in the UI. The Guardian's free
// "Developer" tier (5,000 req/day, free, instant signup) returns the real
// full body text (`bodyText`) for every article, no paywall gating.

const axios = require("axios");
const { attachRelatedPoems } = require("./poemMatching");

const REFRESH_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

// Guardian's multi-value param syntax uses "|" for OR (comma means AND).
const GUARDIAN_SECTIONS =
  "world|politics|technology|science|sport|culture|environment";

// The Guardian's `q` search param only supports AND/OR/parentheses — no NOT
// (unlike NewsData.io's query language) — so the same content-safety intent
// is applied as a post-fetch filter instead of a query string.
const BLOCKED_WORDS = ["violence", "murder", "rape", "gun", "torture"];

function stripHtml(html) {
  return String(html || "").replace(/<[^>]*>/g, "").trim();
}

function isSafeArticle(article) {
  const haystack = `${article.title} ${article.description || ""}`.toLowerCase();
  return !BLOCKED_WORDS.some((word) => haystack.includes(word));
}

let cache = {
  articles: [],
  fetchedAt: null,
};

let refreshPromise = null; // de-dupes concurrent refreshes (e.g. first boot)

// Maps a Guardian API result into the same article shape the rest of the
// app already expects (poemMatching.js, the Pairing model, the client) —
// this is the only place that needs to know about Guardian's response shape.
function mapGuardianArticle(item) {
  const fields = item.fields || {};
  return {
    article_id: item.id,
    title: item.webTitle,
    description: stripHtml(fields.trailText) || null,
    content: fields.bodyText || null,
    link: item.webUrl,
    image_url: fields.thumbnail || null,
    source_id: "The Guardian",
    // The Guardian section (e.g. "football", "world", "lifestyle") — a free
    // signal for the article's register, used by the insight engine to tell a
    // grave story from a light one (see utils/matchExplain.js). Transient:
    // used for phrasing, not persisted.
    section: item.sectionId || null,
    pubDate: item.webPublicationDate,
  };
}

async function fetchAndMatch() {
  const API_KEY = process.env.GUARDIAN_API_KEY;
  const response = await axios.get("https://content.guardianapis.com/search", {
    params: {
      "api-key": API_KEY,
      section: GUARDIAN_SECTIONS,
      "show-fields": "trailText,bodyText,thumbnail",
      "page-size": 30,
      "order-by": "newest",
    },
  });

  const results = response.data?.response?.results || [];
  const articles = results.map(mapGuardianArticle).filter(isSafeArticle);
  await attachRelatedPoems(articles);
  return articles;
}

async function refreshNewsCache() {
  if (refreshPromise) {
    // A refresh is already in flight (e.g. two requests raced on cold start)
    // — piggyback on it instead of hitting the Guardian API twice.
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const articles = await fetchAndMatch();
      cache = { articles, fetchedAt: new Date() };
    } catch (error) {
      // Keep serving the last good cache rather than wiping it on a
      // transient Guardian API / network failure.
      console.error("News cache refresh failed:", error.message);
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

// Returns the cached articles, fetching for the first time if the cache has
// never been populated (e.g. a request arrives before the boot-time refresh
// finishes). Subsequent calls are instant — freshness comes from the
// background interval, not from blocking requests.
async function getNews() {
  if (cache.fetchedAt === null) {
    await refreshNewsCache();
  }
  return cache.articles;
}

// Call once at server startup: warms the cache immediately, then keeps it
// fresh on a timer for the lifetime of the process.
function startNewsCacheRefresher() {
  refreshNewsCache();
  setInterval(refreshNewsCache, REFRESH_INTERVAL_MS);
}

module.exports = { getNews, startNewsCacheRefresher };
