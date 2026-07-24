// Optional maintainer-notification email.
//
// Sends a note when a reader suggests a poem we DON'T have yet, so the
// maintainer can review it as a candidate to add to the corpus. Mirrors the
// optional-and-graceful pattern of utils/unsplash.js: configure the SMTP
// env vars to activate; leave them unset and every send is a silent no-op.
// The suggestion is stored in the DB regardless — email is only the ping.
//
// Env: MAIL_HOST, MAIL_PORT (default 587), MAIL_USER, MAIL_PASS, MAIL_TO.
// A Gmail address + app password works (MAIL_HOST=smtp.gmail.com, PORT=465).

const nodemailer = require("nodemailer");

const { MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASS, MAIL_TO } = process.env;
const CONFIGURED = Boolean(MAIL_HOST && MAIL_USER && MAIL_PASS && MAIL_TO);

// Lazily create a single reusable transport (only when configured).
let transportPromise = null;
function getTransport() {
  if (!transportPromise) {
    const port = Number(MAIL_PORT) || 587;
    transportPromise = Promise.resolve(
      nodemailer.createTransport({
        host: MAIL_HOST,
        port,
        secure: port === 465, // implicit TLS on 465, STARTTLS otherwise
        auth: { user: MAIL_USER, pass: MAIL_PASS },
      })
    );
  }
  return transportPromise;
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Best-effort: emails the maintainer about a new-poem suggestion. Resolves
// true if a message was sent, false otherwise (unconfigured or error). Never
// throws — a mail failure must not break the reader's submission.
async function sendSuggestionEmail(suggestion) {
  if (!CONFIGURED) return false;

  const lines = escapeHtml(suggestion.rawText).replace(/\n/g, "<br />");
  const attribution = [suggestion.titleHint, suggestion.poetHint]
    .filter(Boolean)
    .join(" — ");

  try {
    const transport = await getTransport();
    await transport.sendMail({
      from: `"Poemgram" <${MAIL_USER}>`,
      to: MAIL_TO,
      subject: "New poem suggestion to review",
      html:
        `<p>A reader suggested a poem Poemgram doesn't have yet.</p>` +
        (attribution ? `<p><strong>${escapeHtml(attribution)}</strong></p>` : "") +
        `<blockquote style="border-left:3px solid #6b3fa0;padding-left:12px;color:#333">${lines}</blockquote>` +
        (suggestion.pairingSlug
          ? `<p>Suggested for: <code>${escapeHtml(suggestion.pairingSlug)}</code></p>`
          : "") +
        `<p style="color:#888;font-size:12px">Stored as suggestion ${suggestion._id}.</p>`,
    });
    return true;
  } catch (error) {
    console.error("Could not send suggestion email:", error.message);
    return false;
  }
}

module.exports = { sendSuggestionEmail, MAIL_CONFIGURED: CONFIGURED };
