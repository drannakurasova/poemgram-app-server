// Generates sentence embeddings locally — no external API, no per-call cost,
// no rate limits — using a small pre-trained model run via transformers.js.
//
// The model is downloaded once (cached on disk by the library) and the
// pipeline is created lazily on first use, then reused for every later call.

const MODEL_NAME = "Xenova/all-MiniLM-L6-v2";

let extractorPromise = null;

function getExtractor() {
  if (!extractorPromise) {
    // @xenova/transformers is published as an ES module; this project uses
    // CommonJS, so it must be loaded with a dynamic import().
    extractorPromise = import("@xenova/transformers").then(({ pipeline }) =>
      pipeline("feature-extraction", MODEL_NAME)
    );
  }
  return extractorPromise;
}

// Returns a normalized embedding vector (a plain number[]) representing the
// meaning of `text`. Normalized vectors make cosineSimilarity below cheap to
// compute (and also usable as a plain dot product, if ever needed).
async function embed(text) {
  const extractor = await getExtractor();
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data);
}

// Vectors on a loaded poem are Mongoose arrays, and reading those number by
// number is several times slower than reading a plain array. Each one is copied
// the first time it is compared; the copy goes when the poem does.
const plainCopies = new WeakMap();
function plainVector(vector) {
  if (typeof vector?.toObject !== "function") return vector;
  if (!plainCopies.has(vector)) plainCopies.set(vector, Array.from(vector));
  return plainCopies.get(vector);
}

// Cosine similarity between two equal-length vectors.
// Returns a value in [-1, 1] where 1 means "identical meaning", 0 means
// "unrelated", and negative values mean "opposite meaning".
function cosineSimilarity(a, b) {
  const vectorA = plainVector(a);
  const vectorB = plainVector(b);
  if (
    !Array.isArray(vectorA) ||
    !Array.isArray(vectorB) ||
    vectorA.length === 0 ||
    vectorA.length !== vectorB.length
  ) {
    return 0;
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < vectorA.length; i++) {
    dotProduct += vectorA[i] * vectorB[i];
    magnitudeA += vectorA[i] * vectorA[i];
    magnitudeB += vectorB[i] * vectorB[i];
  }

  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB));
}

module.exports = { embed, cosineSimilarity };
