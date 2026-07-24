const { Schema, model, default: mongoose } = require("mongoose");

// A reader's suggestion of a poem they think fits a news story better than the
// AI's pick. Two flavours, distinguished by `status`:
//
//   reader-pick    — the typed lines were RECOGNISED as a poem already in the
//                    corpus (see utils/recognizePoem.js). Public and upvotable;
//                    surfaces in the "Readers paired this with" strip. Deduped
//                    on (articleId, matchedPoem) so multiple readers championing
//                    the same poem for the same story aggregate into one row.
//
//   pending-review — the lines matched nothing we have, so this is a candidate
//                    poem for the maintainer to review (and maybe add to the
//                    corpus). Emailed on creation; never shown publicly, so the
//                    free-text never reaches other readers.
//
// This is purely additive — it never touches the permanent Pairing.
const suggestionSchema = new Schema(
  {
    articleId: { type: String, required: true, index: true },
    pairingSlug: String,

    // What the reader typed, plus any optional attribution they gave.
    rawText: { type: String, required: true },
    poetHint: String,
    titleHint: String,

    // Set only when recognised as an existing corpus poem.
    matchedPoem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Poem",
      default: null,
    },

    status: {
      type: String,
      enum: ["reader-pick", "pending-review"],
      required: true,
    },

    // Reader-picks accumulate upvotes; the submitter counts as the first.
    upvotes: { type: Number, default: 1 },

    // Whether the maintainer-notification email actually sent (false when
    // email isn't configured — the row is still stored either way).
    emailed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Suggestion = model("Suggestion", suggestionSchema);
module.exports = Suggestion;
