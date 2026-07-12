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
        },
      ],
      select: false,
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const Poem = model("Poem", poemSchema);
module.exports = Poem;
