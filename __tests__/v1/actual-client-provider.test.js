// Ensure required secrets exist before importing modules that load config at module initialization
process.env.API_KEY = process.env.API_KEY || 'test-api-key';
process.env.ACTUAL_SERVER_PASSWORD = process.env.ACTUAL_SERVER_PASSWORD || 'test-password';
jest.mock('fs');
jest.mock('@actual-app/api', () => ({
  init: jest.fn(),
  shutdown: jest.fn(),
}), { virtual: true });

let provider;

describe('Actual Client Provider', () => {
  let actualApi;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetModules();
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation();

    // Mock the config (mutate after module load)
    const cfg = require('../../src/config/config').config;
    cfg.actual = {
      dataDir: '/test/data',
      serverUrl: 'http://localhost:5006',
      serverPassword: 'password',
    };

    // Clean up the module cache to reset singleton state and require provider after config is set
    delete require.cache[require.resolve('../../src/v1/actual-client-provider')];
    provider = require('../../src/v1/actual-client-provider');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    // Clear any pending timers (e.g., the 1-hour timeout set by initializeActualApiClient)
    jest.clearAllTimers();
    // Invalidate the actual API client singleton to prevent hanging timers between tests
    try {
      const provider = require('../../src/v1/actual-client-provider');
      // Access the internals via shutdown if needed or just let module cache cleanup handle it
    } catch (e) {
      // Ignore cleanup errors
    }
  });

  describe('getActualDataDir', () => {
    it('should create directory if it does not exist', () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(false);
      fs.mkdirSync = jest.fn();

      provider.getActualDataDir();

      expect(fs.existsSync).toHaveBeenCalledWith('/test/data');
      expect(fs.mkdirSync).toHaveBeenCalledWith('/test/data', { recursive: true });
    });

    it('should return the configured data directory', () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);

      const result = provider.getActualDataDir();

      expect(result).toBe('/test/data');
    });
  });

  describe('getActualApiClient', () => {
    it('should initialize API client on first call', async () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      const mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);

      const client = await provider.getActualApiClient();

      expect(client).toBeDefined();
    });

    it('should reuse client on subsequent calls within timeout', async () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      const mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);
      
      const client1 = await provider.getActualApiClient();
      const client2 = await provider.getActualApiClient();

      // Both calls should return same instance, and init should only be called once
      expect(client1).toBe(client2);
      expect(mockActualApi.init).toHaveBeenCalledTimes(1);
    });

    it('should configure API client with correct options', async () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      const mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);

      await provider.getActualApiClient();

      expect(mockActualApi.init).toHaveBeenCalledWith({
        dataDir: '/test/data',
        serverURL: 'http://localhost:5006',
        password: 'password',
      });
    });
  });

  describe('getActualApiClient with an Actual session token', () => {
    it('should sign in with the session token and no password', async () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      const mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);
      const cfg = require('../../src/config/config').config;
      cfg.actual = {
        dataDir: '/test/data',
        serverUrl: 'http://localhost:5006',
        serverSessionToken: 'session-token',
      };

      await provider.getActualApiClient();

      expect(mockActualApi.init).toHaveBeenCalledWith({
        dataDir: '/test/data',
        serverURL: 'http://localhost:5006',
        sessionToken: 'session-token',
      });
    });
  });

  describe('failed or concurrent initialization', () => {
    let mockActualApi;

    beforeEach(() => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);
    });

    it('should initialize again on the next call after a failure', async () => {
      mockActualApi.init.mockRejectedValueOnce(new Error('Authentication failed: network-failure'));

      await expect(provider.getActualApiClient()).rejects.toThrow('network-failure');
      await expect(provider.getActualApiClient()).resolves.toBe(mockActualApi);

      expect(mockActualApi.init).toHaveBeenCalledTimes(2);
    });

    it('should share one initialization between concurrent calls', async () => {
      let finishInit;
      mockActualApi.init.mockReturnValueOnce(new Promise((resolve) => { finishInit = resolve; }));

      const calls = Promise.all([provider.getActualApiClient(), provider.getActualApiClient()]);
      finishInit();

      expect(await calls).toEqual([mockActualApi, mockActualApi]);
      expect(mockActualApi.init).toHaveBeenCalledTimes(1);
    });

    it('should reject every concurrent call when the initialization fails', async () => {
      mockActualApi.init.mockRejectedValueOnce(new Error('network-failure'));

      const results = await Promise.allSettled([provider.getActualApiClient(), provider.getActualApiClient()]);

      expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected']);
      expect(mockActualApi.init).toHaveBeenCalledTimes(1);
    });

    it.each(['invalid-password', 'too-many-requests'])('should wait 5 minutes before signing in again after %s', async (code) => {
      const error = Object.assign(new Error(`Authentication failed: ${code}`), { code });
      mockActualApi.init.mockRejectedValueOnce(error);

      await expect(provider.getActualApiClient()).rejects.toBe(error);
      jest.advanceTimersByTime(5 * 60 * 1000 - 1);
      await expect(provider.getActualApiClient()).rejects.toBe(error);
      expect(mockActualApi.init).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(1);
      await expect(provider.getActualApiClient()).resolves.toBe(mockActualApi);
      expect(mockActualApi.init).toHaveBeenCalledTimes(2);
    });

    it('should not wait after a network failure', async () => {
      mockActualApi.init.mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'network-failure' }));

      await expect(provider.getActualApiClient()).rejects.toThrow('offline');
      await expect(provider.getActualApiClient()).resolves.toBe(mockActualApi);
    });
  });

  describe('idle timeout', () => {
    const MINUTE = 60 * 1000;
    let mockActualApi;

    beforeEach(() => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);
    });

    it('should shut the client down after 60 minutes without a request by default', async () => {
      await provider.getActualApiClient();

      await jest.advanceTimersByTimeAsync(60 * MINUTE - 1);
      expect(mockActualApi.shutdown).not.toHaveBeenCalled();

      await jest.advanceTimersByTimeAsync(1);
      expect(mockActualApi.shutdown).toHaveBeenCalledTimes(1);
    });

    it('should count the timeout from the last request, not from the first one', async () => {
      await provider.getActualApiClient();
      await jest.advanceTimersByTimeAsync(50 * MINUTE);
      await provider.getActualApiClient();

      // 70 minutes after the client was opened, 20 after the last request
      await jest.advanceTimersByTimeAsync(20 * MINUTE);
      expect(mockActualApi.shutdown).not.toHaveBeenCalled();
      expect(mockActualApi.init).toHaveBeenCalledTimes(1);

      await jest.advanceTimersByTimeAsync(40 * MINUTE);
      expect(mockActualApi.shutdown).toHaveBeenCalledTimes(1);
    });

    it('should use the configured number of minutes', async () => {
      require('../../src/config/config').config.actualClientIdleTimeoutMinutes = 5;

      await provider.getActualApiClient();

      await jest.advanceTimersByTimeAsync(5 * MINUTE - 1);
      expect(mockActualApi.shutdown).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1);
      expect(mockActualApi.shutdown).toHaveBeenCalledTimes(1);
    });

    it('should open a new client on the first request after the shutdown', async () => {
      await provider.getActualApiClient();
      await jest.advanceTimersByTimeAsync(60 * MINUTE);

      await provider.getActualApiClient();

      expect(mockActualApi.init).toHaveBeenCalledTimes(2);
    });
  });

  describe('runAqlQuery', () => {
    it('should call aqlQuery on the API client', async () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      
      const mockQueryResult = { data: [{ id: 'test' }] };
      const mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
        aqlQuery: jest.fn().mockResolvedValue(mockQueryResult),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);

      const mockQuery = { table: 'accounts', select: ['id'] };
      const result = await provider.runAqlQuery(mockQuery);

      expect(mockActualApi.aqlQuery).toHaveBeenCalledWith(mockQuery);
      expect(result).toEqual(mockQueryResult);
    });

    it('should return query results', async () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      
      const expectedData = { 
        data: [
          { account: 'acc1', total: 5000 },
          { account: 'acc2', total: 3000 }
        ] 
      };
      const mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
        aqlQuery: jest.fn().mockResolvedValue(expectedData),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);

      const mockQuery = { table: 'transactions', groupBy: ['account'] };
      const result = await provider.runAqlQuery(mockQuery);

      expect(result).toEqual(expectedData);
      expect(result.data).toHaveLength(2);
    });

    it('should get API client before running query', async () => {
      const fs = require('fs');
      fs.existsSync = jest.fn().mockReturnValue(true);
      
      const mockActualApi = {
        init: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
        aqlQuery: jest.fn().mockResolvedValue({ data: [] }),
      };
      jest.doMock('@actual-app/api', () => mockActualApi);

      await provider.runAqlQuery({});

      // Verify init was called (meaning getActualApiClient was invoked)
      expect(mockActualApi.init).toHaveBeenCalled();
      expect(mockActualApi.aqlQuery).toHaveBeenCalled();
    });
  });
});
