const { getNews } = require("../utils/newsCache");

const router = require("express").Router();

// GET a list of articles, each paired with its most thematically similar
// poem (if any). Served from the shared in-memory cache (utils/newsCache.js)
// — the same cache /api/poemgram reads — so this never re-fetches NewsData.io
// or re-runs the embedding pipeline per request. Public — the whole site has
// no user accounts.
router.get("/news-in-poems", async (req, res, next) => {
  try {
    res.json(await getNews());
  } catch (error) {
    next(error);
  }
});

module.exports = router;
