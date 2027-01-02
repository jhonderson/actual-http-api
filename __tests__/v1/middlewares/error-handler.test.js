const { errorHandler } = require('../../../src/v1/middlewares/error-handler');

describe('Error Handler Middleware', () => {
  let req, res, next;

  beforeEach(() => {
    req = {};
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    next = jest.fn();
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('errorHandler', () => {
    it('should return 500 for PostError with network-failure', () => {
      const err = new Error('network-failure');
      err.type = 'PostError';

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Error accessing Actual Server, check Actual Server url',
      });
    });

    it('should return 500 for PostError with Not Allowed', () => {
      const err = new Error('Not Allowed');
      err.type = 'PostError';

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Error accessing Actual Server, check Actual Server url',
      });
    });

    it('should return 500 for remote files error', () => {
      const err = new Error('Could not get remote files');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Error accessing Actual Server, check Actual Server password',
      });
    });

    it('should return 404 for not found errors', () => {
      const err = new Error('not found');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'not found' });
    });

    it('should return 404 for No budget errors', () => {
      const err = new Error('No budget');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'No budget' });
    });

    it('should return 404 for destructure errors', () => {
      const err = new Error('Cannot destructure property');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Cannot destructure property' });
    });

    it('should return 400 for Invalid month errors', () => {
      const err = new Error('Invalid month');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid month' });
    });

    it('should return 400 for required field errors', () => {
      const err = new Error('Field required');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Field required' });
    });

    it('should return 400 for Bad date format errors', () => {
      const err = new Error('Bad date format');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Bad date format' });
    });

    it('should return 400 for does not exist on table errors', () => {
      const err = new Error('does not exist on table');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'does not exist on table' });
    });

    it('should return 400 for convert to integer errors', () => {
      const err = new Error('convert to integer');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'convert to integer' });
    });

    it('should return 400 for must be errors', () => {
      const err = new Error('Value must be positive');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Value must be positive' });
    });

    it('should return 500 for unknown errors', () => {
      const err = new Error('Some unknown error');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Unknown error while interacting with Actual Api. See server logs for more information',
      });
    });

    it.each([
      'not-zip-file',
      'invalid-zip-file',
      'invalid-meta-file',
      'zip-too-large',
      'not-ynab4',
      'not-ynab5',
    ])('should return 400 for the %s budget import error', (token) => {
      const err = new Error(`Error importing budget: ${token}`);

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: `Error importing budget: ${token}` });
    });

    it.each(['internal-error', 'unknown'])(
      'should keep the %s budget import error as a 500',
      (token) => {
        const err = new Error(`Error importing budget: ${token}`);

        errorHandler(err, req, res, next);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Unknown error while interacting with Actual Api. See server logs for more information',
        });
      }
    );

    it.each([
      'Cannot delete the last dashboard page',
      'Cannot expand schedule date: invalid recurrence',
      'Invalid start date, use YYYY-MM-DD: x',
      'Invalid end date, use YYYY-MM-DD: x',
    ])('should return 400 for "%s"', (message) => {
      errorHandler(new Error(message), req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: message });
    });

    it.each([
      ['category-automations-get: category "c1" does not exist', 404],
      ['category-automations-set: a refill needs a limit', 400],
    ])('should map "%s" to %i', (message, status) => {
      errorHandler(new Error(message), req, res, next);

      expect(res.status).toHaveBeenCalledWith(status);
      expect(res.json).toHaveBeenCalledWith({ error: message });
    });

    it('should keep the message when an import cannot be uploaded to the server', () => {
      const err = new Error('The budget was imported but could not be uploaded to the Actual server, so it has no sync id and is not reachable. Check the Actual Server connection and retry the import, retrying replaces the incomplete copy');

      errorHandler(err, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: err.message });
    });

    describe('Actual library error codes', () => {
      const checkUrl = 'Error accessing Actual Server, check Actual Server url';
      const checkCredentials = 'Error accessing Actual Server, check Actual Server password or session token';
      const withCode = (code, message = 'library message') => Object.assign(new Error(message), { code });

      it.each([
        ['network-failure', 500, checkUrl],
        ['network', 500, checkUrl],
        ['invalid-password', 500, checkCredentials],
        ['too-many-requests', 500, 'Too many failed sign ins to Actual Server, check Actual Server password and try again in a few minutes'],
        ['token-expired', 500, checkCredentials],
        ['unauthorized', 500, checkCredentials],
        ['budget-not-found', 404, 'library message'],
        ['missing-key', 400, 'The budget is encrypted, the budget-encryption-password header is required'],
        ['decrypt-failure', 400, 'Unable to decrypt the budget, check the budget-encryption-password header'],
        ['old-key-style', 500, 'library message'],
        ['unsupported-key', 500, 'library message'],
        ['out-of-sync-migrations', 500, 'library message'],
        ['out-of-sync', 500, 'library message'],
      ])('should map %s to %i and return the code', (code, status, message) => {
        errorHandler(withCode(code), req, res, next);

        expect(res.status).toHaveBeenCalledWith(status);
        expect(res.json).toHaveBeenCalledWith({ error: message, code });
      });

      it('should keep the message for unavailable remote files and add the code', () => {
        errorHandler(withCode('network-failure', 'Could not get remote files'), req, res, next);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Error accessing Actual Server, check Actual Server password',
          code: 'network-failure',
        });
      });

      it.each(['ENOENT', 'SQLITE_ERROR', 'constructor'])('should not return the undocumented code %s', (code) => {
        errorHandler(withCode(code), req, res, next);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Unknown error while interacting with Actual Api. See server logs for more information',
        });
      });
    });
  });
});
