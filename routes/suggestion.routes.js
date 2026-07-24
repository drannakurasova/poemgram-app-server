const Suggestion = require("../models/Suggestion.model");
const { recognizePoem } = require("../utils/recognizePoem");
const { sendSuggestionEmail } = require("../utils/mailer");

const router = require("express").Router();

// PUBLIC (no auth): readers suggesting a poem they think fits a story better.
// Additive only — nothing here ever writes to the permanent Pairing.

const MAX_TEXT = 2000;

// POST /api/suggestions — submit a suggestion for one story.
// Body: { articleId, pairingSlug?, text, poet?, title? }.
// If the typed lines are recognised as a corpus poem → an upvotable reader
// pick (deduped per story+poem). Otherwise → a pending candidate the
// maintainer is emailed about.
router.post("/", async (req, res, next) => {
  try {
    const { articleId, pairingSlug, text, poet, title } = req.body;
    const rawText = String(text || "").trim().slice(0, MAX_TEXT);

    if (!articleId || !rawText) {
      return res
        .status(400)
        .json({ errorMessage: "articleId and text are required" });
    }

    const recognised = await recognizePoem(rawText);

    if (recognised) {
      const poem = recognised.poem;
      // Aggregate: multiple readers championing the same poem for the same
      // story become one pick with a growing upvote count.
      const pick = await Suggestion.findOneAndUpdate(
        { articleId, matchedPoem: poem._id, status: "reader-pick" },
        {
          $inc: { upvotes: 1 },
          $setOnInsert: {
            articleId,
            pairingSlug,
            rawText,
            poetHint: poet,
            titleHint: title,
            matchedPoem: poem._id,
            status: "reader-pick",
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      const poetDoc = poem.poet || {};
      return res.json({
        outcome: "recognized",
        message: "Good eye — that poem is already in our library.",
        pick: {
          _id: pick._id,
          upvotes: pick.upvotes,
          poem: {
            _id: poem._id,
            title: poem.title,
            poet: { firstName: poetDoc.firstName, lastName: poetDoc.lastName },
          },
        },
      });
    }

    // Not in the corpus — store as a candidate and (best-effort) email it.
    const pending = await Suggestion.create({
      articleId,
      pairingSlug,
      rawText,
      poetHint: poet,
      titleHint: title,
      status: "pending-review",
    });

    const emailed = await sendSuggestionEmail(pending);
    if (emailed) {
      pending.emailed = true;
      await pending.save();
    }

    return res.json({
      outcome: "new",
      message: "New to us — thanks. We've sent it in for review.",
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/suggestions?articleId=... — reader picks for a story, most-upvoted
// first, for the "Readers paired this with" strip. Populates the poem+poet.
// articleId is a query param (not a path segment) because Guardian article
// ids contain slashes.
router.get("/", async (req, res, next) => {
  try {
    const { articleId } = req.query;
    if (!articleId) {
      return res.status(400).json({ errorMessage: "articleId is required" });
    }

    const picks = await Suggestion.find({
      articleId,
      status: "reader-pick",
    })
      .sort({ upvotes: -1, createdAt: 1 })
      .limit(20)
      .populate({ path: "matchedPoem", select: "title poet", populate: { path: "poet", select: "firstName lastName" } });

    res.json({ picks });
  } catch (error) {
    next(error);
  }
});

// POST /api/suggestions/:id/upvote — upvote an existing reader pick. Public;
// the client localStorage-gates repeat votes (a UX nicety, not a control).
router.post("/:id/upvote", async (req, res, next) => {
  try {
    const pick = await Suggestion.findOneAndUpdate(
      { _id: req.params.id, status: "reader-pick" },
      { $inc: { upvotes: 1 } },
      { new: true }
    ).select("upvotes");

    if (!pick) {
      return res.status(404).json({ errorMessage: "Reader pick not found" });
    }

    res.json({ upvotes: pick.upvotes });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
