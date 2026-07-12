const router = require("express").Router();
const Poet = require("../models/Poet.model");

// Public, read-only poet browsing. There's no longer a UI path to create,
// edit, or delete poets — the corpus is managed directly (seed scripts /
// MongoDB), since the site has no user accounts to attribute changes to.

// GET /poet/all-poets to show all the poets from the DB
router.get("/all-poets", async (req, res, next) => {
  try {
    const allPoets = await Poet.find()
      .select({ firstName: 1, lastName: 1, image: 1, bornIn: 1 })
      .sort({ bornIn: 1 });

    res.json({ allPoets });
  } catch (error) {
    next(error);
  }
});

// GET /poet/:poetId/details to show one poet's info
router.get("/:poetId/details", async (req, res, next) => {
  try {
    const foundPoet = await Poet.findById(req.params.poetId);

    res.json(foundPoet);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
