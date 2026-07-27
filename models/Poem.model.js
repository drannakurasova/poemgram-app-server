const { Schema, model, default: mongoose } = require("mongoose");

const poemSchema = new Schema(
  {
    title: String,
    text: String,

    poet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Poet",
    },

    apiId: String,

    // Cached excerpts (natural stanzas, or sliding windows for long/loose
    // ones) with their own semantic-embedding vectors, used to match this
    // poem against news articles on its most resonant slice rather than
    // diluting the match across the whole poem. Hidden from normal queries
    // (select: false) since each embedding is a 384-number array — callers
    // that need it for matching must `.select("+excerpts")`.
    excerpts: {
      type: [
        {
          startLine: Number,
          endLine: Number,
          text: String,
          embedding: [Number],

          // Text-derived matching-quality signals, computed without an
          // embed() call — see FEATURES_VERSION in utils/poemMatching.js.
          // Unset until the phase that computes them lands.
          foregrounding: Number, // Shklovsky-style deviation score, used to
          // pick which excerpt of a winning poem gets quoted.
          stance: {
            valence: Number,
            arousal: Number,
            dominance: Number,
            coverage: Number, // fraction of tokens with a known VAD score
          },
          sourceDomains: [{ name: String, score: Number }],
        },
      ],
      select: false,
      default: [],
    },

    // Version marker for the excerpt-level features above. Bumped whenever a
    // feature is added or its computation changes, so getPoemsWithExcerpts
    // can recompute just the stale features on existing excerpts — WITHOUT
    // regenerating embeddings, which is the expensive, separately-gated step.
    featuresVersion: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

const Poem = model("Poem", poemSchema);
module.exports = Poem;
