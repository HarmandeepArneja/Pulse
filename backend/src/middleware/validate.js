const { HttpError } = require('../lib/httpError');

// Validate a part of the request (body, query or params) against a Zod schema.
// The parsed, type-coerced result is stored on req.valid so handlers never
// touch unvalidated input.
function validate(part, schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new HttpError(400, 'Invalid request', details));
    }
    req.valid = { ...req.valid, [part]: result.data };
    return next();
  };
}

module.exports = { validate };
