# node:22-slim, not alpine: onnxruntime-node ships prebuilt glibc binaries,
# and alpine's musl libc is not a reliably-supported target for it. Slim still
# keeps the image small without that native-binding risk. 22 is current LTS
# and matches local dev (node --version -> v22.18.0), so "works on my machine"
# risk stays low.
FROM node:22-slim

WORKDIR /app

# Dependencies first, source after — this layer only rebuilds when
# package*.json actually changes, not on every code edit.
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Pre-warm the embedding model into this image layer. See
# scripts/warmEmbeddingModel.js for why this matters on Render's free tier
# specifically: without it, every cold start after the service sleeps would
# re-download the model before serving a single request.
RUN node scripts/warmEmbeddingModel.js

ENV NODE_ENV=production

# Documents the app's default port; Render still sets PORT itself at runtime
# and server.js already reads process.env.PORT, so this is informational only.
EXPOSE 5005

CMD ["node", "server.js"]
