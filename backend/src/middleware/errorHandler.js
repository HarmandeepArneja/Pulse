const { HttpError } = require('../lib/httpError');

function notFound(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Express recognises an error handler by its four arguments.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err instanceof HttpError ? err.status : 500;

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({
    error: {
      // Never leak internal error messages (which can include SQL or stack
      // details) to clients. Only HttpErrors carry a client-safe message.
      message: status >= 500 ? 'Something went wrong' : err.message,
      ...(err.details && { details: err.details }),
    },
  });
}

module.exports = { notFound, errorHandler };
