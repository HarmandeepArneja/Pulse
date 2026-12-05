const express = require('express');
const { toPublicUser } = require('../services/userService');

function meRouter() {
  const router = express.Router();

  // The frontend calls this after sign-in to learn the user's role.
  router.get('/', (req, res) => {
    res.json({ user: toPublicUser(req.user) });
  });

  return router;
}

module.exports = { meRouter };
