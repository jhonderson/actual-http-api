process.env.API_KEY = process.env.API_KEY || 'test-api-key';
process.env.ACTUAL_SERVER_PASSWORD = process.env.ACTUAL_SERVER_PASSWORD || 'test-password';

const express = require('express');
const request = require('supertest');

describe('Automation, dashboard, sync, batch and schedule date routes', () => {
  let budget;
  let app;

  beforeEach(() => {
    const methods = {};
    budget = new Proxy(methods, {
      get: (target, name) => (target[name] ??= jest.fn().mockResolvedValue('result')),
    });
    const router = express.Router();
    for (const name of ['automations', 'dashboards', 'sync', 'schedules']) {
      require(`../../../src/v1/routes/${name}`)(router);
    }
    app = express();
    app.use(express.json());
    app.use((req, res, next) => { res.locals.budget = budget; next(); });
    app.use(router);
    app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
  });

  const base = '/budgets/b1';

  it.each([
    ['get', '/categories/c1/automations', undefined, 'getCategoryAutomations', ['c1']],
    ['put', '/categories/c1/automations', { automations: [] }, 'setCategoryAutomations', ['c1', []]],
    ['get', '/categories/c1/automation-cleanup', undefined, 'getCategoryAutomationCleanup', ['c1']],
    ['put', '/categories/c1/automation-cleanup', { cleanup: [] }, 'setCategoryAutomationCleanup', ['c1', []]],
    ['get', '/automation-cleanup-groups', undefined, 'getAutomationCleanupGroups', []],
    ['post', '/automation-cleanup-groups', { name: 'Bills' }, 'createAutomationCleanupGroup', ['Bills']],
    ['get', '/dashboard-pages', undefined, 'getDashboardPages', []],
    ['post', '/dashboard-pages', { name: 'P' }, 'createDashboardPage', ['P']],
    ['patch', '/dashboard-pages/p1', { name: 'P' }, 'renameDashboardPage', ['p1', 'P']],
    ['delete', '/dashboard-pages/p1', undefined, 'deleteDashboardPage', ['p1']],
    ['post', '/dashboard-pages/p1/reset', undefined, 'resetDashboard', ['p1']],
    ['get', '/dashboard-widgets?pageId=p1', undefined, 'getDashboardWidgets', ['p1']],
    ['patch', '/dashboard-widgets', { widgets: [{ id: 'w1', x: 1 }] }, 'updateDashboard', [[{ id: 'w1', x: 1 }]]],
    ['patch', '/dashboard-widgets/w1', { widget: { id: 'other', x: 1 } }, 'updateDashboardWidget', [{ id: 'w1', x: 1 }]],
    ['delete', '/dashboard-widgets/w1', undefined, 'removeDashboardWidget', ['w1']],
    ['post', '/dashboard-widgets/w1/copy', { targetDashboardPageId: 'p2' }, 'copyDashboardWidget', ['w1', 'p2']],
    ['post', '/sync', undefined, 'sync', []],
    ['post', '/schedules/dates', { date: '2027-01-01', count: 1 }, 'getScheduleDates', ['2027-01-01', { count: 1 }]],
  ])('%s %s calls the budget', async (method, path, body, name, args) => {
    const response = await request(app)[method](base + path).send(body);
    expect(response.status).toBe(200);
    expect(budget[name]).toHaveBeenCalledWith(...args);
  });

  it.each([
    ['put', '/categories/c1/automations', {}],
    ['put', '/categories/c1/automation-cleanup', { cleanup: 'x' }],
    ['post', '/automation-cleanup-groups', { name: ' ' }],
    ['post', '/dashboard-pages', {}],
    ['post', '/dashboard-widgets', { widget: { dashboard_page_id: 'p1', type: 'bogus', width: 4, height: 2 } }],
    ['post', '/dashboard-widgets', { widget: { dashboard_page_id: 'p1', type: 'summary-card' } }],
    ['post', '/dashboard-widgets', { widget: { dashboard_page_id: 'p1', type: 'summary-card', width: 4, height: 2, x: 0 } }],
    ['patch', '/dashboard-widgets', { widgets: [{ x: 1 }] }],
    ['patch', '/dashboard-widgets/w1', { widget: { type: 'bogus' } }],
    ['post', '/dashboard-widgets/w1/copy', {}],
    ['post', '/budget-updates', { updates: [] }],
    ['post', '/budget-updates', { updates: [{ month: '2027-01', categoryId: 'c1' }] }],
    ['post', '/budget-updates', { updates: [{ month: '2027-01', categoryId: 'c1', budgeted: '5' }] }],
    ['post', '/schedules/dates', {}],
  ])('%s %s rejects %j', async (method, path, body) => {
    const response = await request(app)[method](base + path).send(body);
    expect(response.status).toBe(400);
  });

  it.each([
    [{ type: 'APIError', message: 'x: category "c1" does not exist' }, 404],
    [{ type: 'APIError', message: 'x: a refill needs a limit' }, 400],
    [Object.assign(new Error('unsupported'), { status: 501 }), 501],
    [new Error('boom'), 500],
  ])('maps library error %o to %i', async (error, status) => {
    budget.getCategoryAutomations.mockRejectedValue(error);
    const response = await request(app).get(`${base}/categories/c1/automations`);
    expect(response.status).toBe(status);
  });

  it('expands the date of a saved schedule', async () => {
    budget.getSchedule.mockResolvedValue({ id: 's1', date: '2027-01-01' });
    await request(app).get(`${base}/schedules/s1/dates?count=2`).expect(200);
    expect(budget.getScheduleDates).toHaveBeenCalledWith('2027-01-01', { count: 2 });
  });
});
