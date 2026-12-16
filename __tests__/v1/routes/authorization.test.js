// Ensure required secrets exist before importing modules that load config at module initialization
process.env.API_KEY = process.env.API_KEY || 'test-api-key';
process.env.ACTUAL_SERVER_PASSWORD = process.env.ACTUAL_SERVER_PASSWORD || 'test-password';

const request = require('supertest');
const express = require('express');

jest.mock('../../../src/v1/budget', () => ({
  Budget: jest.fn().mockResolvedValue({}),
  importBudgetData: jest.fn(),
}));

jest.mock('../../../src/v1/actual-client-provider', () => ({
  getActualApiClient: jest.fn().mockResolvedValue({
    getBudgets: jest.fn().mockResolvedValue([{ name: 'My Finances', groupId: 'sync-id' }]),
  }),
}));

const { config } = require('../../../src/config/config');
const router = require('../../../src/v1/routes/index');

const API_KEY = 'regression-test-key';

// Every route registered on the v1 router, as [METHOD, concrete path] pairs.
function registeredRoutes() {
  return router.stack
    .filter((layer) => layer.route)
    .flatMap((layer) => {
      const path = String(layer.route.path)
        .replace(/[{}]/g, '')
        .replace(/:(\w+)/g, 'test-$1');
      return Object.keys(layer.route.methods)
        .filter((method) => method !== '_all')
        .map((method) => [method.toUpperCase(), path]);
    });
}

describe('v1 API key enforcement (GHSA-2g58-j3cv-r8qx)', () => {
  let originalNodeEnv;
  let originalApiKey;
  let app;

  beforeAll(() => {
    originalNodeEnv = config.nodeEnv;
    originalApiKey = config.apiKey;
    config.nodeEnv = 'production';
    config.apiKey = API_KEY;

    app = express();
    app.use(express.json());
    app.use('/v1', router);
  });

  afterAll(() => {
    config.nodeEnv = originalNodeEnv;
    config.apiKey = originalApiKey;
  });

  const routes = registeredRoutes();

  test('discovers the registered routes', () => {
    expect(routes.length).toBeGreaterThan(20);
    expect(routes).toEqual(expect.arrayContaining([
      ['GET', '/budgets'],
      ['GET', '/actualhttpapiversion'],
    ]));
  });

  test.each(routes)('%s %s returns 403 without x-api-key', async (method, path) => {
    const res = await request(app)[method.toLowerCase()](`/v1${path}`);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Forbidden' });
  });

  test.each(routes)('%s %s returns 403 with a wrong x-api-key', async (method, path) => {
    const res = await request(app)[method.toLowerCase()](`/v1${path}`).set('x-api-key', 'wrong-key');
    expect(res.status).toBe(403);
  });

  test('GET /budgets succeeds with the correct x-api-key', async () => {
    const res = await request(app).get('/v1/budgets').set('x-api-key', API_KEY);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([{ name: 'My Finances', groupId: 'sync-id' }]);
  });

  test('GET /actualhttpapiversion succeeds with the correct x-api-key', async () => {
    const res = await request(app).get('/v1/actualhttpapiversion').set('x-api-key', API_KEY);
    expect(res.status).toBe(200);
    expect(res.body.data.version).toEqual(require('../../../package.json').version);
  });

  test('unknown v1 paths are also gated', async () => {
    const res = await request(app).get('/v1/does-not-exist');
    expect(res.status).toBe(403);
  });
});
