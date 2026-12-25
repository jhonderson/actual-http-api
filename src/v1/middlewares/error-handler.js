
function clientError(res, status, error, message) {
  console.log(message, error);
  res.status(status).json({"error": message});
}

function serverError(res, error, message) {
  console.error(message, error);
  res.status(500).json({"error": message});
}

const errorHandler = (err, req, res, next) => {
  if (err.type == 'PostError'
    && (err.message.includes('Not Allowed')
      || err.message.includes('network-failure'))) {
    serverError(res, err, 'Error accessing Actual Server, check Actual Server url');
  } else if (err.message.includes('Could not get remote files')) {
    serverError(res, err, 'Error accessing Actual Server, check Actual Server password');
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
  } else if (err.message.includes('is not supported by the installed version')) {
    clientError(res, 501, err, err.message);
  } else if (err.message.includes('could not be uploaded to the Actual server')) {
    serverError(res, err, err.message);
  } else {
    serverError(res, err, 'Unknown error while interacting with Actual Api. See server logs for more information');
  }
}

exports.errorHandler = errorHandler;
