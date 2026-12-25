// Ensure required secrets exist before importing modules that load config at module initialization
process.env.API_KEY = process.env.API_KEY || 'test-api-key';
process.env.ACTUAL_SERVER_PASSWORD = process.env.ACTUAL_SERVER_PASSWORD || 'test-password';

describe('Dashboards Routes', () => {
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
      post: jest.fn((path, handler) => {
        handlers[`POST ${path}`] = handler;
      }),
      patch: jest.fn((path, handler) => {
        handlers[`PATCH ${path}`] = handler;
      }),
      delete: jest.fn((path, handler) => {
        handlers[`DELETE ${path}`] = handler;
      }),
    };

    mockBudget = {
      getDashboardPages: jest.fn().mockResolvedValue([{ id: 'page1', name: 'Main' }]),
      createDashboardPage: jest.fn().mockResolvedValue('page2'),
      renameDashboardPage: jest.fn().mockResolvedValue(undefined),
      deleteDashboardPage: jest.fn().mockResolvedValue(undefined),
      resetDashboard: jest.fn().mockResolvedValue(undefined),
      getDashboardWidgets: jest.fn().mockResolvedValue([{ id: 'w1', type: 'summary-card' }]),
      addDashboardWidget: jest.fn().mockResolvedValue(undefined),
      updateDashboard: jest.fn().mockResolvedValue(undefined),
      updateDashboardWidget: jest.fn().mockResolvedValue(undefined),
      removeDashboardWidget: jest.fn().mockResolvedValue(undefined),
      copyDashboardWidget: jest.fn().mockResolvedValue(undefined),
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

  describe('GET /budgets/:budgetSyncId/dashboard-pages', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.get).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-pages',
        expect.any(Function)
      );
    });

    it('should return the dashboard pages', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/dashboard-pages'];

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.getDashboardPages).toHaveBeenCalledWith();
      expect(mockRes.json).toHaveBeenCalledWith({ data: [{ id: 'page1', name: 'Main' }] });
    });

    it('should handle errors from getDashboardPages', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/dashboard-pages'];
      const error = new Error('Failed');
      mockBudget.getDashboardPages.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('POST /budgets/:budgetSyncId/dashboard-pages', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.post).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-pages',
        expect.any(Function)
      );
    });

    it('should create a dashboard page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-pages'];
      mockReq.body = { name: 'New' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.createDashboardPage).toHaveBeenCalledWith('New');
      expect(mockRes.json).toHaveBeenCalledWith({ data: 'page2' });
    });

    it('should reject without name', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-pages'];
      mockReq.body = { name: 'New' };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.createDashboardPage).not.toHaveBeenCalled();
    });

    it('should reject a blank name', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-pages'];
      mockReq.body = { name: 'New' };
      mockReq.body = { name: ' ' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.createDashboardPage).not.toHaveBeenCalled();
    });

    it('should handle errors from createDashboardPage', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-pages'];
      mockReq.body = { name: 'New' };
      const error = new Error('Failed');
      mockBudget.createDashboardPage.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('PATCH /budgets/:budgetSyncId/dashboard-pages/:pageId', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.patch).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-pages/:pageId',
        expect.any(Function)
      );
    });

    it('should rename a dashboard page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      mockReq.body = { name: 'New' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.renameDashboardPage).toHaveBeenCalledWith('page1', 'New');
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard page renamed' });
    });

    it('should reject without name', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      mockReq.body = { name: 'New' };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.renameDashboardPage).not.toHaveBeenCalled();
    });

    it('should reject a blank name', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      mockReq.body = { name: 'New' };
      mockReq.body = { name: ' ' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.renameDashboardPage).not.toHaveBeenCalled();
    });

    it('should handle errors from renameDashboardPage', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      mockReq.body = { name: 'New' };
      const error = new Error('Failed');
      mockBudget.renameDashboardPage.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      mockReq.body = { name: 'New' };
      mockBudget.renameDashboardPage.mockRejectedValueOnce(Object.assign(new Error('Dashboard page not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /budgets/:budgetSyncId/dashboard-pages/:pageId', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.delete).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-pages/:pageId',
        expect.any(Function)
      );
    });

    it('should delete a dashboard page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['DELETE /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.deleteDashboardPage).toHaveBeenCalledWith('page1');
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard page deleted' });
    });

    it('should handle errors from deleteDashboardPage', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['DELETE /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      const error = new Error('Failed');
      mockBudget.deleteDashboardPage.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['DELETE /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      mockBudget.deleteDashboardPage.mockRejectedValueOnce(Object.assign(new Error('Dashboard page not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 400 when deleting the last page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['DELETE /budgets/:budgetSyncId/dashboard-pages/:pageId'];
      mockReq.params = { pageId: 'page1' };
      mockBudget.deleteDashboardPage.mockRejectedValueOnce(Object.assign(new Error('Cannot delete the last dashboard page'), { status: 400 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('POST /budgets/:budgetSyncId/dashboard-pages/:pageId/reset', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.post).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-pages/:pageId/reset',
        expect.any(Function)
      );
    });

    it('should reset a dashboard page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-pages/:pageId/reset'];
      mockReq.params = { pageId: 'page1' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.resetDashboard).toHaveBeenCalledWith('page1');
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard page reset' });
    });

    it('should handle errors from resetDashboard', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-pages/:pageId/reset'];
      mockReq.params = { pageId: 'page1' };
      const error = new Error('Failed');
      mockBudget.resetDashboard.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-pages/:pageId/reset'];
      mockReq.params = { pageId: 'page1' };
      mockBudget.resetDashboard.mockRejectedValueOnce(Object.assign(new Error('Dashboard page not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('GET /budgets/:budgetSyncId/dashboard-widgets', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.get).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-widgets',
        expect.any(Function)
      );
    });

    it('should return the widgets of a page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.query = { pageId: 'page1' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.getDashboardWidgets).toHaveBeenCalledWith('page1');
      expect(mockRes.json).toHaveBeenCalledWith({ data: [{ id: 'w1', type: 'summary-card' }] });
    });

    it('should handle errors from getDashboardWidgets', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['GET /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.query = { pageId: 'page1' };
      const error = new Error('Failed');
      mockBudget.getDashboardWidgets.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('POST /budgets/:budgetSyncId/dashboard-widgets', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.post).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-widgets',
        expect.any(Function)
      );
    });

    it('should add a widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 } };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.addDashboardWidget).toHaveBeenCalledWith({ dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 });
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard widget added' });
    });

    it('should reject without widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 } };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.addDashboardWidget).not.toHaveBeenCalled();
    });

    it('should reject an unknown type', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 } };
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'bogus', width: 4, height: 2 } };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.addDashboardWidget).not.toHaveBeenCalled();
    });

    it('should reject without width', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 } };
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', height: 2 } };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.addDashboardWidget).not.toHaveBeenCalled();
    });

    it('should reject x without y', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 } };
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2, x: 0 } };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.addDashboardWidget).not.toHaveBeenCalled();
    });

    it('should handle errors from addDashboardWidget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 } };
      const error = new Error('Failed');
      mockBudget.addDashboardWidget.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widget: { dashboard_page_id: 'page1', type: 'summary-card', width: 4, height: 2 } };
      mockBudget.addDashboardWidget.mockRejectedValueOnce(Object.assign(new Error('Dashboard page not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /budgets/:budgetSyncId/dashboard-widgets', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.patch).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-widgets',
        expect.any(Function)
      );
    });

    it('should update several widgets', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widgets: [{ id: 'w1', x: 1 }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.updateDashboard).toHaveBeenCalledWith([{ id: 'w1', x: 1 }]);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard widgets updated' });
    });

    it('should reject an empty list', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widgets: [{ id: 'w1', x: 1 }] };
      mockReq.body = { widgets: [] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.updateDashboard).not.toHaveBeenCalled();
    });

    it('should reject a widget without id', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widgets: [{ id: 'w1', x: 1 }] };
      mockReq.body = { widgets: [{ x: 1 }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.updateDashboard).not.toHaveBeenCalled();
    });

    it('should reject an unknown type', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widgets: [{ id: 'w1', x: 1 }] };
      mockReq.body = { widgets: [{ id: 'w1', type: 'bogus' }] };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.updateDashboard).not.toHaveBeenCalled();
    });

    it('should handle errors from updateDashboard', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widgets: [{ id: 'w1', x: 1 }] };
      const error = new Error('Failed');
      mockBudget.updateDashboard.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets'];
      mockReq.body = { widgets: [{ id: 'w1', x: 1 }] };
      mockBudget.updateDashboard.mockRejectedValueOnce(Object.assign(new Error('Dashboard widget not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /budgets/:budgetSyncId/dashboard-widgets/:widgetId', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.patch).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-widgets/:widgetId',
        expect.any(Function)
      );
    });

    it('should update the widget named in the path', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { widget: { id: 'other', x: 1 } };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.updateDashboardWidget).toHaveBeenCalledWith({ id: 'w1', x: 1 });
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard widget updated' });
    });

    it('should reject without widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { widget: { id: 'other', x: 1 } };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.updateDashboardWidget).not.toHaveBeenCalled();
    });

    it('should reject an unknown type', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { widget: { id: 'other', x: 1 } };
      mockReq.body = { widget: { type: 'bogus' } };

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.updateDashboardWidget).not.toHaveBeenCalled();
    });

    it('should handle errors from updateDashboardWidget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { widget: { id: 'other', x: 1 } };
      const error = new Error('Failed');
      mockBudget.updateDashboardWidget.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { widget: { id: 'other', x: 1 } };
      mockBudget.updateDashboardWidget.mockRejectedValueOnce(Object.assign(new Error('Dashboard widget not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 400 for library validation errors', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['PATCH /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { widget: { id: 'other', x: 1 } };
      mockBudget.updateDashboardWidget.mockRejectedValueOnce({ type: 'APIError', message: 'a refill needs a limit' });

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /budgets/:budgetSyncId/dashboard-widgets/:widgetId', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.delete).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-widgets/:widgetId',
        expect.any(Function)
      );
    });

    it('should remove a widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['DELETE /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.removeDashboardWidget).toHaveBeenCalledWith('w1');
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard widget removed' });
    });

    it('should handle errors from removeDashboardWidget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['DELETE /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      const error = new Error('Failed');
      mockBudget.removeDashboardWidget.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['DELETE /budgets/:budgetSyncId/dashboard-widgets/:widgetId'];
      mockReq.params = { widgetId: 'w1' };
      mockBudget.removeDashboardWidget.mockRejectedValueOnce(Object.assign(new Error('Dashboard widget not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('POST /budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy', () => {
    it('should register the route', () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      expect(mockRouter.post).toHaveBeenCalledWith(
        '/budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy',
        expect.any(Function)
      );
    });

    it('should copy a widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { targetDashboardPageId: 'page2' };

      await handler(mockReq, mockRes, mockNext);

      expect(mockBudget.copyDashboardWidget).toHaveBeenCalledWith('w1', 'page2');
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Dashboard widget copied' });
    });

    it('should reject without targetDashboardPageId', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { targetDashboardPageId: 'page2' };
      mockReq.body = {};

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockBudget.copyDashboardWidget).not.toHaveBeenCalled();
    });

    it('should handle errors from copyDashboardWidget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { targetDashboardPageId: 'page2' };
      const error = new Error('Failed');
      mockBudget.copyDashboardWidget.mockRejectedValueOnce(error);

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should return 404 for an unknown page', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { targetDashboardPageId: 'page2' };
      mockBudget.copyDashboardWidget.mockRejectedValueOnce(Object.assign(new Error('Dashboard page not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 404 for an unknown widget', async () => {
      const dashboardsModule = require('../../../src/v1/routes/dashboards');
      dashboardsModule(mockRouter);

      const handler = handlers['POST /budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy'];
      mockReq.params = { widgetId: 'w1' };
      mockReq.body = { targetDashboardPageId: 'page2' };
      mockBudget.copyDashboardWidget.mockRejectedValueOnce(Object.assign(new Error('Dashboard widget not found'), { status: 404 }));

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
