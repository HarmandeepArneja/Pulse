const express = require('express');
const { HttpError } = require('../lib/httpError');
const { verifySlackSignature } = require('../slack/verifySignature');
const {
  OPEN_CHECKIN_ACTION,
  CHECKIN_MODAL_ID,
  checkInModal,
  thankYouModal,
  parseCheckInSubmission,
} = require('../slack/messages');
const { findUserForSlack } = require('../services/slackUsers');
const { createCheckIn } = require('../services/checkinService');

const MAX_BODY_BYTES = 100 * 1024;

// Reads the body exactly as Slack sent it. The signature covers these raw
// bytes, so we must check it before anything parses or re-encodes the body.
// (We read the stream ourselves instead of using a body parser, because some
// hosts, Vercel included, attach their own lazy req.body.)
async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function verifiedSlackForm(signingSecret) {
  return async (req, res, next) => {
    const rawBody = await readRawBody(req);
    const valid = verifySlackSignature({
      signingSecret,
      timestamp: req.get('x-slack-request-timestamp'),
      signature: req.get('x-slack-signature'),
      rawBody,
    });
    if (!valid) throw new HttpError(401, 'Invalid Slack signature');
    // Slack sends slash commands and button clicks as form-encoded data.
    req.slackForm = Object.fromEntries(new URLSearchParams(rawBody));
    next();
  };
}

const HELP_TEXT =
  'Pulse helps your team spot burnout early.\n' +
  '• `/pulse` or `/pulse checkin` opens your daily check-in.\n' +
  '• Your answers are private. Managers only see team averages from 3 or more people.';

// Slack must get an answer within 3 seconds, so every handler does one quick
// thing and replies. Slow work (scoring, sending prompts) runs in the daily job.
function slackRouter({ prisma, slackClient, signingSecret }) {
  const router = express.Router();
  router.use(verifiedSlackForm(signingSecret));

  // The /pulse slash command.
  router.post('/commands', async (req, res) => {
    const { command, text = '', trigger_id: triggerId } = req.slackForm;
    const subcommand = text.trim().toLowerCase();
    if (command !== '/pulse' || subcommand === 'help') {
      return res.json({ response_type: 'ephemeral', text: HELP_TEXT });
    }
    if (subcommand === '' || subcommand === 'checkin' || subcommand === 'check-in') {
      await slackClient.views.open({ trigger_id: triggerId, view: checkInModal() });
      return res.status(200).end(); // empty reply: Slack shows nothing extra
    }
    return res.json({ response_type: 'ephemeral', text: `I don't know "${text.trim()}".\n${HELP_TEXT}` });
  });

  // Button clicks and form submissions.
  router.post('/interactions', async (req, res) => {
    const payload = JSON.parse(req.slackForm.payload ?? '{}');

    if (payload.type === 'block_actions' && payload.actions?.some((a) => a.action_id === OPEN_CHECKIN_ACTION)) {
      await slackClient.views.open({ trigger_id: payload.trigger_id, view: checkInModal() });
      return res.status(200).end();
    }

    if (payload.type === 'view_submission' && payload.view?.callback_id === CHECKIN_MODAL_ID) {
      const { checkIn, errors } = parseCheckInSubmission(payload.view);
      if (errors) return res.json({ response_action: 'errors', errors });

      const user = await findUserForSlack(prisma, slackClient, payload.user.id);
      if (!user) {
        return res.json({
          response_action: 'errors',
          errors: { mood: 'No Pulse account matches your Slack email. Ask your Pulse admin to add you.' },
        });
      }
      await createCheckIn(prisma, user.id, checkIn, 'slack');
      return res.json({ response_action: 'update', view: thankYouModal() });
    }

    // Anything else (for example the modal being closed) needs no action.
    return res.status(200).end();
  });

  return router;
}

module.exports = { slackRouter };
