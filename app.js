// ℹ️ Gets access to environment variables/settings
// https://www.npmjs.com/package/dotenv
require("dotenv").config();

// ℹ️ Connects to the database
require("./db");

// Handles http requests (express is node js framework)
// https://www.npmjs.com/package/express
const express = require("express");

const app = express();

// ℹ️ This function is getting exported from the config folder. It runs most pieces of middleware
require("./config")(app);

// Health check for the hosting platform to poll (e.g. Render's configured
// Health Check Path) — confirms the process is up AND can actually reach
// MongoDB, not just that Node hasn't crashed. 503 on a broken DB connection
// so the platform can tell the difference and act on it (e.g. restart).
const mongoose = require("mongoose");
app.get("/health", (req, res) => {
  const dbUp = mongoose.connection.readyState === 1; // 1 = connected
  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? "ok" : "degraded",
    db: mongoose.STATES[mongoose.connection.readyState],
  });
});

// 👇 Start handling routes here
const indexRoutes = require("./routes/index.routes");
app.use("/api", indexRoutes);

// Reader poem-suggestions (recognise-or-review). Public, additive — never
// touches the permanent pairings.
const suggestionRoutes = require("./routes/suggestion.routes");
app.use("/api/suggestions", suggestionRoutes);

// Public social-share preview pages (/p/:slug). Mounted at the root rather
// than under /api because these are URLs people share / crawlers fetch
// directly — they serve Open Graph HTML, not JSON.
const shareRoutes = require("./routes/share.routes");
app.use("/", shareRoutes);

// ❗ To handle errors. Routes that don't exist or errors that you handle in specific routes
require("./error-handling")(app);

module.exports = app;
