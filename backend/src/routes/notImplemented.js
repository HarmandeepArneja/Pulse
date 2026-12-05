const express = require('express');
const { HttpError } = require('../lib/httpError');

// Placeholder for features that come in later steps. Answering 501 (rather
// than 200 with a "to be implemented" message) means the frontend can't
// mistake a missing feature for real, empty data.
function notImplementedRouter(feature) {
  const router = express.Router();
  router.use(() => {
    throw new HttpError(501, `${feature} is not available yet`);
  });
  return router;
}

module.exports = { notImplementedRouter };
