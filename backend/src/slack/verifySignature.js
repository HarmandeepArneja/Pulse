const crypto = require('node:crypto');

// Slack signs every request it sends us with a secret only Slack and Pulse
// know. Checking the signature proves the request really came from Slack;
// without it anyone could post fake check-ins to this URL.
// https://api.slack.com/authentication/verifying-requests-from-slack
const MAX_AGE_SECONDS = 60 * 5; // reject old requests so they can't be replayed

function verifySlackSignature({ signingSecret, timestamp, signature, rawBody, now = Date.now() }) {
  if (!timestamp || !signature) return false;
  const age = Math.abs(Math.floor(now / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > MAX_AGE_SECONDS) return false;

  const expected = `v0=${crypto.createHmac('sha256', signingSecret).update(`v0:${timestamp}:${rawBody}`).digest('hex')}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  // timingSafeEqual takes the same time whether the first or last character
  // differs, so an attacker can't guess the signature one character at a time.
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { verifySlackSignature };
