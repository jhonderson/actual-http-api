// Ensure required secrets exist before importing modules that load config at module initialization
process.env.API_KEY = process.env.API_KEY || 'test-api-key';
process.env.ACTUAL_SERVER_PASSWORD = process.env.ACTUAL_SERVER_PASSWORD || 'test-password';

describe('Sync and Batch Routes', () => {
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
      post: jest.fn((path, handler) => {
        handlers[`POST ${path}`] = handler;
      }),
    };

    mockBudget = {
      sync: jest.fn().mockResolvedValue(undefined),
      batchUpdateMonthCategories: jest.fn().mockResolvedValue(undefined),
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

  describe('POST /budgets/:budgetSyncId/sync', () => {
    it('should register the route', () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      expect(mockRouter.post).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/sync',
        expect.any(Function)
      );
    });

    it('should sync the budget', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/sync'];

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.sync).toHaveBeenCalledWith();
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Budget synced' });
    });

    it('should handle errors from sync', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/sync'];
      const error = new Error('Failed');
      mockBudget.sync.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('POST /budgets/:budgetSyncId/budget-updates', () => {
    it('should register the route', () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      expect(mockRouter.post).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/budget-updates',
        expect.any(Function)
      );
    });

    it('should apply the updates', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.batchUpdateMonthCategories).toHaveBeenCalledWith([{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }]);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Budget updated' });
    });

    it('should reject an empty list', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };
      mockReq.body = { updates: [] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.batchUpdateMonthCategories).not.toHaveBeenCalled();
    });

    it('should reject without month', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };
      mockReq.body = { updates: [{ categoryId: 'cat1', budgeted: 1 }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.batchUpdateMonthCategories).not.toHaveBeenCalled();
    });

    it('should reject without budgeted or carryover', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1' }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.batchUpdateMonthCategories).not.toHaveBeenCalled();
    });

    it('should reject a non integer budgeted', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: '5' }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.batchUpdateMonthCategories).not.toHaveBeenCalled();
    });

    it('should reject a non boolean carryover', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100, carryover: 'yes' }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.batchUpdateMonthCategories).not.toHaveBeenCalled();
    });

    it('should handle errors from batchUpdateMonthCategories', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };
      const error = new Error('Failed');
      mockBudget.batchUpdateMonthCategories.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown category', async () => {
      const syncModule = require('../../../src/v1/routes/sync');
      syncModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/budget-updates'];
      mockReq.body = { updates: [{ month: '2027-01', categoryId: 'cat1', budgeted: 100 }] };
      mockBudget.batchUpdateMonthCategories.mockRejectedValueOnce(Object.assign(new Error('category not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
