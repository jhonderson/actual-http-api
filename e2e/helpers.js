const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const actual = require('@actual-app/api');
const packageLock = require('../package-lock.json');

const API_URL = 'http://127.0.0.1:15007/v1';
const SERVER_URL = 'http://127.0.0.1:15006';
const SERVER_PASSWORD = 'e2e-server-password';
const API_KEY = 'e2e-api-key';
const BUDGET_PASSWORD = 'e2e-budget-password';

const dataDirs = [];

// The server version always matches the installed library
function compose(...args) {
  execFileSync('docker', ['compose', '-f', path.join(__dirname, 'docker-compose.yml'), ...args], {
    stdio: 'inherit',
    env: { ...process.env, ACTUAL_VERSION: packageLock.packages['node_modules/@actual-app/api'].version },
  });
}

// Retries until check() stops throwing, and fails with its last error
async function eventually(check, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await check();
    } catch (err) {
      if (Date.now() > deadline) throw err;
      await sleep(250);
    }
  }
}

async function waitForUrl(url) {
  await eventually(async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  }, 60000);
}

async function startApi(...composeArgs) {
  compose('up', '-d', '--no-deps', ...composeArgs, 'api');
  await waitForUrl('http://127.0.0.1:15007/api-docs/swagger.json');
}

async function startActualServer() {
  compose('up', '-d', 'actual');
  await waitForUrl(`${SERVER_URL}/info`);
  const res = await fetch(`${SERVER_URL}/account/bootstrap`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: SERVER_PASSWORD }),
  });
  if (!res.ok) throw new Error(`Unable to set the server password: ${await res.text()}`);
}

// Calls the API and returns the status with the parsed body (a Buffer when it is not JSON)
async function request(method, url, { body, headers, apiKey = API_KEY } = {}) {
  const isFile = Buffer.isBuffer(body);
  const res = await fetch(API_URL + url, {
    method,
    headers: {
      ...(apiKey && { 'x-api-key': apiKey }),
      ...(body && { 'content-type': isFile ? 'application/zip' : 'application/json' }),
      ...headers,
    },
    body: body && !isFile ? JSON.stringify(body) : body,
  });
  const isJson = (res.headers.get('content-type') || '').includes('json');
  return { status: res.status, body: isJson ? await res.json() : Buffer.from(await res.arrayBuffer()) };
}

// A client of the official library that does not go through the API, with its own empty data folder
async function withLibrary(callback) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'actual-http-api-e2e-'));
  dataDirs.push(dataDir);
  await actual.init({ dataDir, serverURL: SERVER_URL, password: SERVER_PASSWORD });
  try {
    return await callback(actual);
  } finally {
    await actual.shutdown();
  }
}

// The API has no endpoint to create an empty budget, so they are created with the library
async function createBudgets() {
  return withLibrary(async () => {
    await actual.runImport('Plain', async () => {});
    await actual.runImport('Encrypted', async () => {
      await actual.createAccount({ name: 'Secret account' }, 777);
    });
    const { error } = await actual.internal.send('key-make', { password: BUDGET_PASSWORD });
    if (error) throw new Error(`Unable to encrypt the budget: ${JSON.stringify(error)}`);
    await actual.sync();
    const budgets = await actual.getBudgets();
    const syncId = (name) => budgets.find((budget) => budget.name === name && budget.groupId).groupId;
    return { plain: syncId('Plain'), encrypted: syncId('Encrypted') };
  });
}

function cleanUp() {
  try {
    compose('logs', '--no-color');
  } finally {
    compose('down', '--volumes');
    dataDirs.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true }));
  }
}

module.exports = {
  BUDGET_PASSWORD, compose, createBudgets, cleanUp, eventually, request, startActualServer, startApi, withLibrary,
};
