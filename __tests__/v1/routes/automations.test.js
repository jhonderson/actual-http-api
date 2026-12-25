// Ensure required secrets exist before importing modules that load config at module initialization
process.env.API_KEY = process.env.API_KEY || 'test-api-key';
process.env.ACTUAL_SERVER_PASSWORD = process.env.ACTUAL_SERVER_PASSWORD || 'test-password';

describe('Automations Routes', () => {
  let mockRouter;
  let mockBudget;
  let mockReq;
  let mockRes;
  let mockNext;
  let handlers;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();

    handlers = {};

    mockRouter = {
      get: jest.fn((path, handler) => {
        handlers[`GET ${path}`] = handler;
      }),
      put: jest.fn((path, handler) => {
        handlers[`PUT ${path}`] = handler;
      }),
      post: jest.fn((path, handler) => {
        handlers[`POST ${path}`] = handler;
      }),
    };

    mockBudget = {
      getCategoryAutomations: jest.fn().mockResolvedValue([{ type: 'refill' }]),
      setCategoryAutomations: jest.fn().mockResolvedValue(undefined),
      getCategoryAutomationCleanup: jest.fn().mockResolvedValue([{ role: 'source' }]),
      setCategoryAutomationCleanup: jest.fn().mockResolvedValue(undefined),
      getAutomationCleanupGroups: jest.fn().mockResolvedValue([{ id: 'g1', name: 'Bills' }]),
      createAutomationCleanupGroup: jest.fn().mockResolvedValue('g1'),
    };

    mockReq = {
      params: {},
      query: {},
      body: {},
    };

    mockRes = {
      json: jest.fn().mockReturnThis(),
      status: jest.fn().mockReturnThis(),
      locals: {
        budget: mockBudget,
      },
    };

    mockNext = jest.fn();
  });

  describe('GET /budgets/:budgetSyncId/categories/:categoryId/automations', () => {
    it('should register the route', () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      expect(mockRouter.get).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/categories/:categoryId/automations',
        expect.any(Function)
      );
    });

    it('should return the automations of a category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.getCategoryAutomations).toHaveBeenCalledWith('cat1');
      expect(mockRes.json).toHaveBeenCalledWith({ data: [{ type: 'refill' }] });
    });

    it('should handle errors from getCategoryAutomations', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      const error = new Error('Failed');
      mockBudget.getCategoryAutomations.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 501 when the library lacks support', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockBudget.getCategoryAutomations.mockRejectedValueOnce(Object.assign(new Error('not supported'), { status: 501 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(501);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 404 for an unknown category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockBudget.getCategoryAutomations.mockRejectedValueOnce({ type: 'APIError', message: 'category "c1" does not exist' });

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('PUT /budgets/:budgetSyncId/categories/:categoryId/automations', () => {
    it('should register the route', () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      expect(mockRouter.put).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/categories/:categoryId/automations',
        expect.any(Function)
      );
    });

    it('should replace the automations of a category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { automations: [{ type: 'refill' }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.setCategoryAutomations).toHaveBeenCalledWith('cat1', [{ type: 'refill' }]);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Automations updated' });
    });

    it('should reject without automations', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { automations: [{ type: 'refill' }] };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.setCategoryAutomations).not.toHaveBeenCalled();
    });

    it('should reject automations that is not an array', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { automations: [{ type: 'refill' }] };
      mockReq.body = { automations: 'x' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.setCategoryAutomations).not.toHaveBeenCalled();
    });

    it('should handle errors from setCategoryAutomations', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { automations: [{ type: 'refill' }] };
      const error = new Error('Failed');
      mockBudget.setCategoryAutomations.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 501 when the library lacks support', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { automations: [{ type: 'refill' }] };
      mockBudget.setCategoryAutomations.mockRejectedValueOnce(Object.assign(new Error('not supported'), { status: 501 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(501);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 404 for an unknown category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { automations: [{ type: 'refill' }] };
      mockBudget.setCategoryAutomations.mockRejectedValueOnce({ type: 'APIError', message: 'category "c1" does not exist' });

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 400 for library validation errors', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automations'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { automations: [{ type: 'refill' }] };
      mockBudget.setCategoryAutomations.mockRejectedValueOnce({ type: 'APIError', message: 'a refill needs a limit' });

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('GET /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup', () => {
    it('should register the route', () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      expect(mockRouter.get).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/categories/:categoryId/automation-cleanup',
        expect.any(Function)
      );
    });

    it('should return the cleanup of a category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.getCategoryAutomationCleanup).toHaveBeenCalledWith('cat1');
      expect(mockRes.json).toHaveBeenCalledWith({ data: [{ role: 'source' }] });
    });

    it('should handle errors from getCategoryAutomationCleanup', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      const error = new Error('Failed');
      mockBudget.getCategoryAutomationCleanup.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 501 when the library lacks support', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockBudget.getCategoryAutomationCleanup.mockRejectedValueOnce(Object.assign(new Error('not supported'), { status: 501 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(501);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 404 for an unknown category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockBudget.getCategoryAutomationCleanup.mockRejectedValueOnce({ type: 'APIError', message: 'category "c1" does not exist' });

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup', () => {
    it('should register the route', () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      expect(mockRouter.put).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/categories/:categoryId/automation-cleanup',
        expect.any(Function)
      );
    });

    it('should replace the cleanup of a category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { cleanup: [{ role: 'source' }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.setCategoryAutomationCleanup).toHaveBeenCalledWith('cat1', [{ role: 'source' }]);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Cleanup roles updated' });
    });

    it('should reject without cleanup', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { cleanup: [{ role: 'source' }] };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.setCategoryAutomationCleanup).not.toHaveBeenCalled();
    });

    it('should reject cleanup that is not an array', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { cleanup: [{ role: 'source' }] };
      mockReq.body = { cleanup: 'x' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.setCategoryAutomationCleanup).not.toHaveBeenCalled();
    });

    it('should handle errors from setCategoryAutomationCleanup', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { cleanup: [{ role: 'source' }] };
      const error = new Error('Failed');
      mockBudget.setCategoryAutomationCleanup.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 501 when the library lacks support', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { cleanup: [{ role: 'source' }] };
      mockBudget.setCategoryAutomationCleanup.mockRejectedValueOnce(Object.assign(new Error('not supported'), { status: 501 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(501);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 404 for an unknown category', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { cleanup: [{ role: 'source' }] };
      mockBudget.setCategoryAutomationCleanup.mockRejectedValueOnce({ type: 'APIError', message: 'category "c1" does not exist' });

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 400 for library validation errors', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['PUT /budgets/:budgetSyncId/categories/:categoryId/automation-cleanup'];
      mockReq.params = { categoryId: 'cat1' };
      mockReq.body = { cleanup: [{ role: 'source' }] };
      mockBudget.setCategoryAutomationCleanup.mockRejectedValueOnce({ type: 'APIError', message: 'a refill needs a limit' });

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('GET /budgets/:budgetSyncId/automation-cleanup-groups', () => {
    it('should register the route', () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      expect(mockRouter.get).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/automation-cleanup-groups',
        expect.any(Function)
      );
    });

    it('should return the cleanup groups', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/automation-cleanup-groups'];

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.getAutomationCleanupGroups).toHaveBeenCalledWith();
      expect(mockRes.json).toHaveBeenCalledWith({ data: [{ id: 'g1', name: 'Bills' }] });
    });

    it('should handle errors from getAutomationCleanupGroups', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/automation-cleanup-groups'];
      const error = new Error('Failed');
      mockBudget.getAutomationCleanupGroups.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 501 when the library lacks support', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/automation-cleanup-groups'];
      mockBudget.getAutomationCleanupGroups.mockRejectedValueOnce(Object.assign(new Error('not supported'), { status: 501 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(501);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('POST /budgets/:budgetSyncId/automation-cleanup-groups', () => {
    it('should register the route', () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      expect(mockRouter.post).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/automation-cleanup-groups',
        expect.any(Function)
      );
    });

    it('should create a cleanup group', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/automation-cleanup-groups'];
      mockReq.body = { name: 'Bills' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.createAutomationCleanupGroup).toHaveBeenCalledWith('Bills');
      expect(mockRes.json).toHaveBeenCalledWith({ data: 'g1' });
    });

    it('should reject without name', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/automation-cleanup-groups'];
      mockReq.body = { name: 'Bills' };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.createAutomationCleanupGroup).not.toHaveBeenCalled();
    });

    it('should reject a blank name', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/automation-cleanup-groups'];
      mockReq.body = { name: 'Bills' };
      mockReq.body = { name: ' ' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.createAutomationCleanupGroup).not.toHaveBeenCalled();
    });

    it('should handle errors from createAutomationCleanupGroup', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/automation-cleanup-groups'];
      mockReq.body = { name: 'Bills' };
      const error = new Error('Failed');
      mockBudget.createAutomationCleanupGroup.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 501 when the library lacks support', async () => {
      const automationsModule = require('../../../src/v1/routes/automations');
      automationsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/automation-cleanup-groups'];
      mockReq.body = { name: 'Bills' };
      mockBudget.createAutomationCleanupGroup.mockRejectedValueOnce(Object.assign(new Error('not supported'), { status: 501 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(501);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
