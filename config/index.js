// We reuse this import in order to have access to the `body` property in requests
const express = require("express");

// ℹ️ Responsible for the messages you see in the terminal as requests are coming in
// https://www.npmjs.com/package/morgan
const logger = require("morgan");

// ℹ️ Needed when we deal with cookies (we will when dealing with authentication)
// https://www.npmjs.com/package/cookie-parser
const cookieParser = require("cookie-parser");

// ℹ️ Needed to accept from requests from 'the outside'. CORS stands for cross origin resource sharing
// unless the request if from the same domain, by default express wont accept POST requests
const cors = require("cors");

// ℹ️ Sets a standard set of security-related response headers (clickjacking
// protection, MIME-sniffing protection, HSTS, etc).
// https://www.npmjs.com/package/helmet
const helmet = require("helmet");

const FRONTEND_URL = process.env.ORIGIN || "http://localhost:5173";

// Middleware configuration
module.exports = (app) => {
  app.set("trust proxy", 1);

  // Content-Security-Policy is off, not left on default: the /p/:slug share
  // pages (routes/share.routes.js) redirect real visitors to the SPA with an
  // inline <script>window.location.replace(...)</script>, and helmet's
  // default CSP blocks inline scripts. Every other protection stays on
  // (clickjacking, MIME-sniffing, HSTS, etc) — CSP is the only one that
  // collides with something this app actually does.
  app.use(helmet({ contentSecurityPolicy: false }));

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. curl, Postman)
        if (!origin) return callback(null, true);
        // Always allow any localhost port (covers all Vite dev ports)
        if (/^http:\/\/localhost:\d+$/.test(origin)) return callback(null, true);
        // In production, allow the configured FRONTEND_URL
        if (origin === FRONTEND_URL) return callback(null, true);
        callback(new Error("Not allowed by CORS"));
      },
    })
  );

  // In development environment the app logs
  app.use(logger("dev"));

  // To have access to `body` property in the request
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());

  // Serve static assets from /public (e.g. og-default.png, the fallback
  // Open Graph image used by the /p/:slug share previews).
  app.use(express.static("public"));
};
