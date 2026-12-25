// Handles errors that the shared error handler would otherwise report as a 500:
// the ones carrying an explicit status, and the validation errors of the Actual library.
exports.handleRouteError = (err, res, next) => {
  let status = err.status;
  if (!status && err.type === 'APIError') {
    status = /not found|category ".*" does not exist/.test(err.message) ? 404 : 400;
  }
  if (!status) {
    next(err);
    return;
  }
  res.status(status).json({ error: err.message });
};

exports.badRequest = (message) => Object.assign(new Error(message), { status: 400 });
