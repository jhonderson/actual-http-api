const { config } = require('../config/config');
const { createDirIfDoesNotExist } = require('../utils/utils');

// Actual blocks the sign in after 5 failures in 15 minutes, so a rejected password is not retried on every request
const LOGIN_RETRY_DELAY_MS = 5 * 60 * 1000;
const LOGIN_FAILURE_CODES = ['invalid-password', 'too-many-requests'];

let actualApi;
let pendingInitialization;
let loginError;
let loginRetryAt = 0;
let idleTimer;

function getActualDataDir() {
  createDirIfDoesNotExist(config.actual.dataDir);
  return config.actual.dataDir;
}

async function initializeActualApiClient() {
  if (Date.now() < loginRetryAt) {
    throw loginError;
  }
  const client = require('@actual-app/api');
  // A session token (or an Actual API key) signs in without the password; otherwise use the server password.
  const credentials = config.actual.serverSessionToken
    ? { sessionToken: config.actual.serverSessionToken }
    : { password: config.actual.serverPassword };
  try {
    await client.init({
        dataDir: getActualDataDir(),
        serverURL: config.actual.serverUrl,
        ...credentials,
    });
  } catch (error) {
    if (LOGIN_FAILURE_CODES.includes(error.code)) {
      loginError = error;
      loginRetryAt = Date.now() + LOGIN_RETRY_DELAY_MS;
    }
    throw error;
  }
  // Kept only once it is signed in, so after a failure the next request tries again
  actualApi = client;
  console.log('Actual api client initialized successfully');
}

async function invalidateActualApiClient() {
  idleTimer = null;
  await actualApi.shutdown();
  actualApi = null;
  console.log('Actual api client was shut down successfully');
}

exports.getActualDataDir = () => getActualDataDir();

exports.getActualApiClient = async () => {
  if (!actualApi) {
    // Requests that arrive while the client is starting wait for the same initialization
    pendingInitialization ??= initializeActualApiClient().finally(() => {
      pendingInitialization = null;
    });
    await pendingInitialization;
  }
  // The client is shut down only after a period with no requests, so a long run of requests
  // is never cut off half-way. Each request already syncs the open budget with the server.
  clearTimeout(idleTimer);
  idleTimer = setTimeout(invalidateActualApiClient, config.actualClientIdleTimeoutMinutes * 60 * 1000);
  return actualApi;
};

exports.runAqlQuery = async (query) => {
  const api = await exports.getActualApiClient();
  return api.aqlQuery(query);
};
