const Pairing = require("../models/Pairing.model");

const router = require("express").Router();

// PUBLIC (no auth): these power the shareable, login-free pairing pages.

// GET /api/pairings — paginated list, newest first.
// Query params: page (1-based, default 1), limit (default 20, max 100).
// Returns { pairings, total, page, totalPages } so the client can render
// pagination controls without a second request.
router.get("/", async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const page  = Math.max(1, Number(req.query.page)  || 1);
    const skip  = (page - 1) * limit;

    const [pairings, total] = await Promise.all([
      Pairing.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: "poem",
          populate: { path: "poet", select: "firstName lastName" },
        }),
      Pairing.countDocuments(),
    ]);

    res.json({ pairings, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    next(error);
  }
});

// GET /api/pairings/today — a single featured pairing for the day.
// Picks the best-scoring pairing persisted in the last 36 hours (a small
// buffer over the 24h "day" so a slow news cycle doesn't leave it empty);
// falls back to the single most recent pairing ever if nothing that fresh
// exists yet. Declared before "/:slug" so "today" isn't swallowed as a slug.
router.get("/today", async (req, res, next) => {
  try {
    const since = new Date(Date.now() - 36 * 60 * 60 * 1000);

    let pairing = await Pairing.findOne({ createdAt: { $gte: since } })
      .sort({ matchScore: -1 })
      .populate({
        path: "poem",
        populate: { path: "poet", select: "firstName lastName" },
      });

    if (!pairing) {
      pairing = await Pairing.findOne()
        .sort({ createdAt: -1 })
        .populate({
          path: "poem",
          populate: { path: "poet", select: "firstName lastName" },
        });
    }

    if (!pairing) {
      return res.status(404).json({ errorMessage: "No pairings yet" });
    }

    res.json(pairing);
  } catch (error) {
    next(error);
  }
});

// POST /api/pairings/:slug/feedback — increments a 👍/👎 counter. Public, no
// auth: this is reader sentiment on a shareable page, not a protected action.
// Body: { vote: "up" | "down" }.
router.post("/:slug/feedback", async (req, res, next) => {
  try {
    const { vote } = req.body;
    if (vote !== "up" && vote !== "down") {
      return res
        .status(400)
        .json({ errorMessage: "vote must be 'up' or 'down'" });
    }

    const pairing = await Pairing.findOneAndUpdate(
      { slug: req.params.slug },
      { $inc: { [`feedback.${vote}`]: 1 } },
      { new: true }
    ).select("slug feedback");

    if (!pairing) {
      return res.status(404).json({ errorMessage: "Pairing not found" });
    }

    res.json({ feedback: pairing.feedback });
  } catch (error) {
    next(error);
  }
});

// GET /api/pairings/:slug — one pairing, with its poem + poet populated.
// Drives the client's /pairing/:slug detail page.
router.get("/:slug", async (req, res, next) => {
  try {
    const pairing = await Pairing.findOne({ slug: req.params.slug }).populate({
      path: "poem",
      populate: { path: "poet", select: "firstName lastName" },
    });

    if (pairing === null) {
      return res.status(404).json({ errorMessage: "Pairing not found" });
    }

    res.json(pairing);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
