// Optional Unsplash backdrop fetcher.
//
// Used to supply a contextual cover image for pairings where the source
// article has no image_url. Set UNSPLASH_ACCESS_KEY in your .env to activate;
// leave it unset and every call returns null — the pairing still works, it
// just uses the og-default.png fallback for social previews.
//
// Free tier: 50 req/hr (demo), 5 000 req/hr after production approval at
// https://unsplash.com/oauth/applications
//
// No npm dependencies — uses Node's built-in `https` module.

const https = require("https");

const ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY || null;

/**
 * Fetches a random landscape photo from Unsplash matching `query`.
 * Returns the `regular` URL (~1080 px wide) on success, null otherwise.
 * Never throws; callers treat null as "no image found".
 *
 * @param {string} query  Search terms, e.g. "Ode to Autumn poetry"
 * @returns {Promise<string|null>}
 */
function fetchUnsplashImage(query) {
  return new Promise((resolve) => {
    if (!ACCESS_KEY) {
      resolve(null);
      return;
    }

    const url =
      "https://api.unsplash.com/photos/random" +
      `?query=${encodeURIComponent(query)}` +
      "&orientation=landscape" +
      `&client_id=${ACCESS_KEY}`;

    https
      .get(url, { headers: { "Accept-Version": "v1" } }, (res) => {
        let raw = "";
        res.on("data", (chunk) => { raw += chunk; });
        res.on("end", () => {
          try {
            const json = JSON.parse(raw);
            // json.urls.regular is the 1080px-wide version — good quality,
            // reasonable file size for social cards.
            resolve((json.urls && json.urls.regular) || null);
          } catch {
            resolve(null);
          }
        });
      })
      .on("error", () => resolve(null));
  });
}

module.exports = { fetchUnsplashImage };
