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

    // Cached semantic-embedding vector for `title` + `text`, used to match
    // this poem against news articles by meaning rather than keyword overlap.
    // Hidden from normal queries (select: false) since it's a 384-number
    // array — callers that need it for matching must `.select("+embedding")`.
    embedding: {
      type: [Number],
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

const Poem = model("Poem", poemSchema);
module.exports = Poem;
