const Poem = require("../models/Poem.model");

const router = require("express").Router();

// Public, read-only poem browsing. There's no longer a UI path to create,
// edit, or delete poems — the corpus is managed directly (seed scripts /
// MongoDB), since the site has no user accounts to attribute changes to.

// GET /poem/all-poems to show all the poems from the DB
router.get("/all-poems", async (req, res, next) => {
  try {
    const allPoems = await Poem.find()
      .select({ title: 1, createdAt: 1 })
      .populate("poet");

    res.json({ allPoems });
  } catch (error) {
    next(error);
  }
});

// GET /poem/:poemId/details to show one poem's info
router.get("/:poemId/details", async (req, res, next) => {
  try {
    const foundPoem = await Poem.findById(req.params.poemId).populate("poet");

    res.json([foundPoem]);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
