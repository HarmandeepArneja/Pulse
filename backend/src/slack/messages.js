const { createCheckInSchema } = require('../validation/checkIn');

// Slack "Block Kit" layouts for the check-in prompt and form, plus a parser
// that turns a submitted form back into a check-in. Kept free of any network
// code so they are easy to test.

const OPEN_CHECKIN_ACTION = 'open_checkin';
const CHECKIN_MODAL_ID = 'pulse_checkin';

const MOOD_LABELS = {
  1: '😞 1 · Awful',
  2: '😣 2',
  3: '😟 3 · Rough',
  4: '🙁 4',
  5: '😐 5 · Okay',
  6: '🙂 6',
  7: '😊 7 · Good',
  8: '😄 8',
  9: '😁 9',
  10: '🤩 10 · Great',
};

const option = (value, text) => ({ text: { type: 'plain_text', text }, value: String(value) });
const scaleOptions = (labels = {}) =>
  Array.from({ length: 10 }, (_, i) => option(i + 1, labels[i + 1] ?? String(i + 1)));

function selectBlock({ blockId, label, placeholder, optional, labels }) {
  return {
    type: 'input',
    block_id: blockId,
    optional,
    label: { type: 'plain_text', text: label },
    element: {
      type: 'static_select',
      action_id: 'value',
      placeholder: { type: 'plain_text', text: placeholder },
      options: scaleOptions(labels),
    },
  };
}

function checkInPromptMessage(firstName) {
  const text = `Hi ${firstName}, how are you feeling today? Your daily Pulse check-in takes 30 seconds.`;
  return {
    text, // shown in notifications and by screen readers
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text } },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            action_id: OPEN_CHECKIN_ACTION,
            style: 'primary',
            text: { type: 'plain_text', text: 'Check in' },
          },
        ],
      },
      {
        type: 'context',
        elements: [{ type: 'mrkdwn', text: 'Managers only ever see team averages from 3 or more people.' }],
      },
    ],
  };
}

function checkInModal() {
  return {
    type: 'modal',
    callback_id: CHECKIN_MODAL_ID,
    title: { type: 'plain_text', text: 'Daily check-in' },
    submit: { type: 'plain_text', text: 'Submit' },
    close: { type: 'plain_text', text: 'Cancel' },
    blocks: [
      selectBlock({ blockId: 'mood', label: 'How is your mood today?', placeholder: 'Pick 1 to 10', optional: false, labels: MOOD_LABELS }),
      selectBlock({ blockId: 'energy', label: 'Energy (1 = drained, 10 = full of energy)', placeholder: 'Optional', optional: true }),
      selectBlock({ blockId: 'stress', label: 'Stress (1 = calm, 10 = overwhelmed)', placeholder: 'Optional', optional: true }),
      selectBlock({ blockId: 'workload', label: 'Workload (1 = light, 10 = too much)', placeholder: 'Optional', optional: true }),
      {
        type: 'input',
        block_id: 'reflection',
        optional: true,
        label: { type: 'plain_text', text: 'Anything on your mind?' },
        hint: { type: 'plain_text', text: 'Private to you. Your manager never sees what you write here.' },
        element: { type: 'plain_text_input', action_id: 'value', multiline: true, max_length: 1000 },
      },
    ],
  };
}

const thankYouModal = () => ({
  type: 'modal',
  title: { type: 'plain_text', text: 'Daily check-in' },
  close: { type: 'plain_text', text: 'Done' },
  blocks: [{ type: 'section', text: { type: 'mrkdwn', text: '✅ Thanks, your check-in is saved. See your trends in Pulse any time.' } }],
});

// Maps the form's block ids to check-in fields.
const FIELD_FOR_BLOCK = { mood: 'moodScore', energy: 'energyLevel', stress: 'stressLevel', workload: 'workloadLevel' };

// Returns { checkIn } on success or { errors } keyed by block id, the shape
// Slack needs to show an error under the right field.
function parseCheckInSubmission(view) {
  const values = view?.state?.values ?? {};
  const input = {};
  for (const [blockId, field] of Object.entries(FIELD_FOR_BLOCK)) {
    const selected = values[blockId]?.value?.selected_option?.value;
    if (selected !== undefined) input[field] = Number(selected);
  }
  const reflection = values.reflection?.value?.value;
  if (reflection && reflection.trim()) input.reflection = reflection;

  // The same Zod schema the website uses, so Slack can't bypass validation.
  const result = createCheckInSchema.safeParse(input);
  if (result.success) return { checkIn: result.data };

  const blockForField = Object.fromEntries(Object.entries(FIELD_FOR_BLOCK).map(([b, f]) => [f, b]));
  const errors = {};
  for (const issue of result.error.issues) {
    const blockId = blockForField[issue.path[0]] ?? 'reflection';
    errors[blockId] ??= issue.path[0] === 'moodScore' ? 'Please pick your mood' : 'Please check this answer';
  }
  return { errors };
}

module.exports = {
  OPEN_CHECKIN_ACTION,
  CHECKIN_MODAL_ID,
  checkInPromptMessage,
  checkInModal,
  thankYouModal,
  parseCheckInSubmission,
};
