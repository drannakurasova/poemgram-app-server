// Triggers the sentence-embedding model's download-and-cache at DOCKER BUILD
// TIME instead of on first request. See the Dockerfile for the reasoning:
// Render's free tier resets the container's filesystem on every wake from
// sleep, so without this, every cold start would re-download the model over
// the network before it could serve a single request. Baking the cache into
// the image layer makes cold starts pay only Render's own spin-up delay, not
// a fresh ~23MB download on top of it.
//
// No env vars or secrets needed — this is purely local model loading.

const { embed } = require("../utils/embeddings");

embed("warm up the embedding pipeline")
  .then((vector) => {
    console.log(`Model warmed — embedding dimension ${vector.length}`);
    process.exit(0);
  })
  .catch((error) => {
    console.error("Failed to warm the embedding model:", error);
    process.exit(1);
  });
