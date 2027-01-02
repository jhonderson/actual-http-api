
const CHECK_URL_MESSAGE = 'Error accessing Actual Server, check Actual Server url';
const CHECK_CREDENTIALS_MESSAGE = 'Error accessing Actual Server, check Actual Server password or session token';

// Stable codes the Actual library sets on common connection and download failures, see
// https://actualbudget.org/docs/api/#handling-errors. When there is no message here the
// library's own message is returned.
const LIBRARY_ERRORS = new Map([
  ['network-failure', { status: 500, message: CHECK_URL_MESSAGE }],
  ['network', { status: 500, message: CHECK_URL_MESSAGE }],
  ['invalid-password', { status: 500, message: CHECK_CREDENTIALS_MESSAGE }],
  ['too-many-requests', { status: 500, message: 'Too many failed sign ins to Actual Server, check Actual Server password and try again in a few minutes' }],
  ['token-expired', { status: 500, message: CHECK_CREDENTIALS_MESSAGE }],
  ['unauthorized', { status: 500, message: CHECK_CREDENTIALS_MESSAGE }],
  ['budget-not-found', { status: 404 }],
  ['missing-key', { status: 400, message: 'The budget is encrypted, the budget-encryption-password header is required' }],
  ['decrypt-failure', { status: 400, message: 'Unable to decrypt the budget, check the budget-encryption-password header' }],
  ['old-key-style', { status: 500 }],
  ['unsupported-key', { status: 500 }],
  ['out-of-sync-migrations', { status: 500 }],
  ['out-of-sync', { status: 500 }],
]);

function errorBody(error, message) {
  return LIBRARY_ERRORS.has(error.code)
    ? { "error": message, "code": error.code }
    : { "error": message };
}

function clientError(res, status, error, message) {
  console.log(message, error);
  res.status(status).json(errorBody(error, message));
}

function serverError(res, error, message) {
  console.error(message, error);
  res.status(500).json(errorBody(error, message));
}

const errorHandler = (err, req, res, next) => {
  if (err.type == 'PostError'
    && (err.message.includes('Not Allowed')
      || err.message.includes('network-failure'))) {
    serverError(res, err, CHECK_URL_MESSAGE);
  } else if (err.message.includes('Could not get remote files')) {
    serverError(res, err, 'Error accessing Actual Server, check Actual Server password');
  } else if (LIBRARY_ERRORS.has(err.code)) {
    const { status, message = err.message } = LIBRARY_ERRORS.get(err.code);
    if (status >= 500) {
      serverError(res, err, message);
    } else {
      clientError(res, status, err, message);
    }
  } else if (err.message.includes('not found')
    || err.message.includes('Not found')
    || err.message.includes('No budget')
    || err.message.includes('Cannot destructure property')
    || /category ".*" does not exist/.test(err.message)) {
    clientError(res, 404, err, err.message);
  } else if (err.message.includes('Invalid month')
    || err.message.includes('required')
    || err.message.includes('Bad date format')
    || err.message.includes('does not exist on table')
    || err.message.includes('convert to integer')
    || err.message.includes('must be')
    || err.message.includes('Cannot delete the last dashboard page')
    || err.message.includes('Cannot expand schedule date')
    || err.message.includes('Invalid start date')
    || err.message.includes('Invalid end date')
    // Validation errors the Actual library reports for automations
    || err.message.startsWith('category-automation')
    // Errors the Actual library reports for an unusable uploaded budget file
    || err.message.includes('not-zip-file')
    || err.message.includes('invalid-zip-file')
    || err.message.includes('invalid-meta-file')
    || err.message.includes('zip-too-large')
    || err.message.includes('not-ynab4')
    || err.message.includes('not-ynab5')
  ) {
    clientError(res, 400, err, err.message);
  } else if (err.message.includes('could not be uploaded to the Actual server')) {
    serverError(res, err, err.message);
  } else {
    serverError(res, err, 'Unknown error while interacting with Actual Api. See server logs for more information');
  }
}

exports.errorHandler = errorHandler;
