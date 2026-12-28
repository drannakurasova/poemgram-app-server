// Puts the best pairings where readers see them.
//
// The news page shows only the first few stories of the feed. The feed arrives
// in newsroom order, so without this a weak pairing can take one of those places
// while a strong one sits unseen further down.

const LEAD_SIZE = 5;
// No subject takes over the top of the page.
const MAX_PER_GROUP = 2;
// Closeness lost per day of age, so the page keeps moving: about the gap between
// a very good pairing and a decent one after two days.
const FADE_PER_DAY = 0.04;
const DAY_MS = 24 * 60 * 60 * 1000;

// Guardian sections that feel like one subject to a reader. Any other section
// counts as a subject of its own.
const GROUPS = {
  news: ["world", "politics", "uk-news", "us-news", "australia-news", "global-development", "law"],
  culture: ["culture", "film", "music", "books", "stage", "artanddesign", "tv-and-radio", "games"],
  life: ["lifeandstyle", "fashion", "food", "travel", "society", "education"],
  money: ["business", "money"],
  nature: ["environment", "science"],
  sport: ["sport", "football"],
};

function groupOf(article) {
  const name = Object.keys(GROUPS).find((group) => GROUPS[group].includes(article.section));
  return name || article.section;
}

function orderForReaders(articles, now = Date.now()) {
  // No notes in this database yet: leave the feed as it is.
  if (!articles.some((article) => Number.isFinite(article.closeness))) return articles;

  const strength = (article) => {
    const published = new Date(article.pubDate).getTime();
    const days = Number.isFinite(published) ? Math.max(0, now - published) / DAY_MS : 0;
    return article.closeness - FADE_PER_DAY * days;
  };

  const lead = [];
  const perGroup = {};
  const poems = new Set();
  const ranked = articles
    .filter((article) => article.relatedPoem && Number.isFinite(article.closeness))
    .sort((a, b) => strength(b) - strength(a));

  for (const article of ranked) {
    if (lead.length === LEAD_SIZE) break;
    const group = groupOf(article);
    const poemId = String(article.relatedPoem._id);
    if ((perGroup[group] || 0) >= MAX_PER_GROUP || poems.has(poemId)) continue;
    perGroup[group] = (perGroup[group] || 0) + 1;
    poems.add(poemId);
    lead.push(article);
  }

  return [...lead, ...articles.filter((article) => !lead.includes(article))];
}

module.exports = { orderForReaders };
