const router = require("express").Router();
const { getNews } = require("../utils/newsCache");
const { orderForReaders } = require("../utils/feedOrder");
router.get("/", (req, res, next) => {
  res.json("All good in here");
});

// GET to show a home page with news from api and random poem and poet.
// Served from the in-memory cache (utils/newsCache.js) — refreshed on a
// timer, not on every request — so this is instant regardless of traffic.
router.get("/poemgram", async (req, res, next) => {
  try {
    // The page shows only the summary, so the full article text stays here.
    const articles = orderForReaders(await getNews());
    res.json(articles.map(({ content, ...article }) => article));
  } catch (error) {
    next(error);
  }
});

const poemRouter = require("./poem.routes");
router.use("/poem", poemRouter);

const poetRouter = require("./poet.routes");
router.use("/poet", poetRouter);

const newsRouter = require("./news.routes");
router.use("/news", newsRouter);

const pairingRouter = require("./pairing.routes");
router.use("/pairings", pairingRouter);

module.exports = router;
