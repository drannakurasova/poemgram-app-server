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

    // Stories this poem must never be paired with, and, for poems that only
    // suit one kind of story, the only ones it may be. Topic names come from
    // TOPICS in utils/contentSafety.js, which applies the rules.
    neverFor: { type: [String], default: undefined },
    onlyFor: { type: [String], default: undefined },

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

    // What the poem is for: see utils/poemNotes.js. Loaded from
    // seeds/poem-notes.json by scripts/addPoemNotes.js.
    notes: {
      type: [
        {
          _id: false,
          when: String,
          line: String,
          show: String,
          embedding: [Number],
        },
      ],
      select: false,
      default: undefined,
    },
    // How close this poem's notes and passages come to an average story, so a
    // poem that sits near everything doesn't win on that alone.
    noteAverage: { type: Number, select: false },
    passageAverage: { type: Number, select: false },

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
