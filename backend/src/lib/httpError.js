// An error that knows which HTTP status it should produce. Route handlers
// throw these and the central error handler turns them into responses, so
// every endpoint reports errors in the same shape.
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

module.exports = { HttpError };
