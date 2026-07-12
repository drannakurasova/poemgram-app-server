const { Schema, model } = require("mongoose");

const poetSchema = new Schema(
  {
    firstName: {
      type: String,
      trim: true,
      required: true,
    },

    lastName: {
      type: String,
      trim: true,
      required: true,
    },

    image: {
      type: String,
    },

    bornIn: Number,

    bio: {
      type: String,
    },

    bioSource: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

const Poet = model("Poet", poetSchema);
module.exports = Poet;
