// Mock environment variables first
process.env.NODE_ENV = 'test';
process.env.API_KEY = 'test-key';

// Mock modules before requiring budget
jest.mock('../../src/config/config.js', () => ({
  loadMandatorySecret: jest.fn((name) => 'test-secret')
}));

jest.mock('dotenv');
jest.mock('../../src/v1/actual-client-provider');
jest.mock('../../src/utils/utils');
jest.mock('fs');
jest.mock('path');

const { Budget, importBudgetData } = require('../../src/v1/budget');
const { getActualApiClient, getActualDataDir, runAqlQuery } = require('../../src/v1/actual-client-provider');
const { 
  currentLocalDate, 
  formatDateToISOString, 
  listSubDirectories, 
  getFileContent 
} = require('../../src/utils/utils');
const fs = require('fs');
const path = require('path');

describe('Budget Module', () => {
  let mockActualApi;

  beforeEach(() => {
    jest.clearAllMocks();

    mockActualApi = {
      loadBudget: jest.fn().mockResolvedValue(undefined),
      sync: jest.fn().mockResolvedValue(undefined),
      downloadBudget: jest.fn().mockResolvedValue(undefined),
      getBudgetMonths: jest.fn().mockResolvedValue([]),
      getBudgetMonth: jest.fn().mockResolvedValue({
        categoryGroups: [
          {
            id: 'cg1',
            categories: [
              { id: 'cat1', budgeted: 1000, carryover: 0 },
              { id: 'cat2', budgeted: 500, carryover: 0 }
            ]
          }
        ]
      }),
      setBudgetAmount: jest.fn().mockResolvedValue(undefined),
      setBudgetCarryover: jest.fn().mockResolvedValue(undefined),
      applyCategoryTemplate: jest.fn().mockResolvedValue(undefined),
      getCategoryTemplateAmount: jest.fn().mockResolvedValue(3900),
      getAccounts: jest.fn().mockResolvedValue([
        { id: 'acc1', name: 'Checking', balance: 5000 }
      ]),
      getAccountBalance: jest.fn().mockResolvedValue(5000),
      createAccount: jest.fn().mockResolvedValue({ id: 'acc2' }),
      updateAccount: jest.fn().mockResolvedValue({ id: 'acc1', name: 'Updated' }),
      deleteAccount: jest.fn().mockResolvedValue(undefined),
      closeAccount: jest.fn().mockResolvedValue(undefined),
      reopenAccount: jest.fn().mockResolvedValue(undefined),
      getAccountGroups: jest.fn().mockResolvedValue([
        { id: 'ag1', name: 'Everyday Banking' }
      ]),
      createAccountGroup: jest.fn().mockResolvedValue('ag2'),
      updateAccountGroup: jest.fn().mockResolvedValue(undefined),
      deleteAccountGroup: jest.fn().mockResolvedValue(undefined),
      getTransactions: jest.fn().mockResolvedValue([
        { id: 'txn1', amount: 100, payee: 'Store' }
      ]),
      addTransactions: jest.fn().mockResolvedValue(['txn2']),
      importTransactions: jest.fn().mockResolvedValue(['txn3']),
      updateTransaction: jest.fn().mockResolvedValue({ id: 'txn1', amount: 150 }),
      deleteTransaction: jest.fn().mockResolvedValue(undefined),
      batchBudgetUpdates: jest.fn().mockImplementation(callback => callback()),
      getCategories: jest.fn().mockResolvedValue([
        { id: 'cat1', name: 'Groceries' }
      ]),
      createCategory: jest.fn().mockResolvedValue({ id: 'cat2' }),
      updateCategory: jest.fn().mockResolvedValue({ id: 'cat1', name: 'Food' }),
      deleteCategory: jest.fn().mockResolvedValue(undefined),
      getCategoryGroups: jest.fn().mockResolvedValue([
        { id: 'cg1', name: 'Essential' }
      ]),
      createCategoryGroup: jest.fn().mockResolvedValue({ id: 'cg2' }),
      updateCategoryGroup: jest.fn().mockResolvedValue({ id: 'cg1', name: 'Essentials' }),
      deleteCategoryGroup: jest.fn().mockResolvedValue(undefined),
      getPayees: jest.fn().mockResolvedValue([
        { id: 'payee1', name: 'Amazon' }
      ]),
      createPayee: jest.fn().mockResolvedValue({ id: 'payee2' }),
      updatePayee: jest.fn().mockResolvedValue({ id: 'payee1', name: 'Amazon Prime' }),
      deletePayee: jest.fn().mockResolvedValue(undefined),
      holdBudgetForNextMonth: jest.fn().mockResolvedValue(undefined),
      resetBudgetHold: jest.fn().mockResolvedValue(undefined),
      runBankSync: jest.fn().mockResolvedValue(undefined),
      getRules: jest.fn().mockResolvedValue([
        { id: 'rule1', description: 'Auto-categorize' }
      ]),
      getPayeeRules: jest.fn().mockResolvedValue([
        { id: 'rule1', payeeId: 'payee1' }
      ]),
      createRule: jest.fn().mockResolvedValue({ id: 'rule2' }),
      updateRule: jest.fn().mockResolvedValue({ id: 'rule1', description: 'Updated' }),
      deleteRule: jest.fn().mockResolvedValue(undefined),
      getSchedules: jest.fn().mockResolvedValue([
        { id: 'schedule1', name: 'Monthly Rent', amount: -150000 }
      ]),
      createSchedule: jest.fn().mockResolvedValue('schedule2'),
      updateSchedule: jest.fn().mockResolvedValue({ id: 'schedule1', name: 'Updated Rent' }),
      deleteSchedule: jest.fn().mockResolvedValue(undefined),
      getBudgets: jest.fn().mockResolvedValue([
        { id: 'budget1', groupId: 'sync1', name: 'Personal Budget' }
      ]),
      getTags: jest.fn().mockResolvedValue([
        { id: 'tag1', tag: 'important', color: '#ff0000', description: 'Important tag' }
      ]),
      createTag: jest.fn().mockResolvedValue({ id: 'tag2', tag: 'newtag' }),
      updateTag: jest.fn().mockResolvedValue({ id: 'tag1', tag: 'updated' }),
      deleteTag: jest.fn().mockResolvedValue(undefined),
      mergeTransactions: jest.fn().mockResolvedValue('txn1'),
      setPreference: jest.fn().mockResolvedValue(undefined),
      getPreferences: jest.fn().mockResolvedValue({
        dateFormat: 'MM/dd/yyyy',
        numberFormat: 'comma-dot',
      }),
      getNote: jest.fn().mockResolvedValue({ id: 'cat1', note: 'Category note' }),
      updateNote: jest.fn().mockResolvedValue(undefined),
      exportBudget: jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
      shutdown: jest.fn(),
      q: jest.fn(() => ({
        filter: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        calculate: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        offset: jest.fn().mockReturnThis(),
        options: jest.fn().mockReturnThis(),
      })),
      runQuery: jest.fn(),
      aqlQuery: jest.fn().mockResolvedValue({ data: [] }),
    };

    getActualApiClient.mockResolvedValue(mockActualApi);
    runAqlQuery.mockResolvedValue({ data: [] });
    currentLocalDate.mockReturnValue(new Date('2024-01-15'));
    formatDateToISOString.mockReturnValue('2024-01-15');
    listSubDirectories.mockReturnValue(['budget1']);
    getFileContent.mockReturnValue(JSON.stringify({
      id: 'budget1',
      groupId: 'sync1',
      name: 'Personal Budget'
    }));
    getActualDataDir.mockReturnValue('/data/actual');
    fs.existsSync.mockReturnValue(true);
    path.join.mockImplementation((...args) => args.join('/'));
  });

  describe('Budget Initialization', () => {
    it('should download budget when syncId is not cached', async () => {
      await Budget('sync-new', undefined);
      expect(mockActualApi.downloadBudget).toHaveBeenCalledWith('sync-new');
    });

    it('should download budget with password when provided', async () => {
      await Budget('sync-pwd', 'password123');
      expect(mockActualApi.downloadBudget).toHaveBeenCalledWith('sync-pwd', {
        password: 'password123'
      });
    });

    it('should load and sync cached budgets when no password is provided', async () => {
      getFileContent.mockReturnValueOnce(JSON.stringify({
        id: 'budget-cached-plain',
        groupId: 'sync-cached-plain',
        name: 'Cached Plain Budget'
      }));

      await Budget('sync-cached-plain');

      jest.clearAllMocks();
      getActualApiClient.mockResolvedValue(mockActualApi);

      await Budget('sync-cached-plain');

      expect(mockActualApi.loadBudget).toHaveBeenCalledWith('budget-cached-plain');
      expect(mockActualApi.sync).toHaveBeenCalledTimes(1);
      expect(mockActualApi.downloadBudget).not.toHaveBeenCalled();
      expect(listSubDirectories).not.toHaveBeenCalled();
      expect(getFileContent).not.toHaveBeenCalled();
    });

    it('should download cached budgets with password instead of loading and syncing', async () => {
      getFileContent.mockReturnValueOnce(JSON.stringify({
        id: 'budget-cached-encrypted',
        groupId: 'sync-cached-encrypted',
        name: 'Cached Encrypted Budget'
      }));

      await Budget('sync-cached-encrypted', 'first-password');

      jest.clearAllMocks();
      getActualApiClient.mockResolvedValue(mockActualApi);

      await Budget('sync-cached-encrypted', 'reopen-password');

      expect(mockActualApi.downloadBudget).toHaveBeenCalledWith('sync-cached-encrypted', {
        password: 'reopen-password'
      });
      expect(mockActualApi.loadBudget).not.toHaveBeenCalled();
      expect(mockActualApi.sync).not.toHaveBeenCalled();
      expect(listSubDirectories).not.toHaveBeenCalled();
      expect(getFileContent).not.toHaveBeenCalled();
    });
  });

  describe('Months Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all budget months', async () => {
      mockActualApi.getBudgetMonths.mockResolvedValue(['2024-01', '2024-02']);
      const months = await budget.getMonths();
      expect(months).toEqual(['2024-01', '2024-02']);
    });

    it('should get a specific month', async () => {
      const month = await budget.getMonth('2024-01');
      expect(mockActualApi.getBudgetMonth).toHaveBeenCalledWith('2024-01');
      expect(month.categoryGroups).toBeDefined();
    });

    it('should get categories for a specific month', async () => {
      const categories = await budget.getMonthCategories('2024-01');
      expect(categories.length).toBeGreaterThan(0);
      expect(categories[0].id).toBe('cat1');
    });

    it('should get a specific category for a month', async () => {
      const category = await budget.getMonthCategory('2024-01', 'cat1');
      expect(category.id).toBe('cat1');
    });

    it('should get category groups for a month', async () => {
      const groups = await budget.getMonthCategoryGroups('2024-01');
      expect(groups).toHaveLength(1);
      expect(groups[0].id).toBe('cg1');
    });

    it('should get a specific category group for a month', async () => {
      const group = await budget.getMonthCategoryGroup('2024-01', 'cg1');
      expect(group.id).toBe('cg1');
    });
  });

  describe('Month Category Updates', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should update month category budgeted amount', async () => {
      await budget.updateMonthCategory('2024-01', 'cat1', { budgeted: 1500 });
      expect(mockActualApi.setBudgetAmount).toHaveBeenCalledWith('2024-01', 'cat1', 1500);
    });

    it('should update month category carryover', async () => {
      await budget.updateMonthCategory('2024-01', 'cat1', { carryover: true });
      expect(mockActualApi.setBudgetCarryover).toHaveBeenCalledWith('2024-01', 'cat1', true);
    });

    it('should update both budgeted and carryover', async () => {
      await budget.updateMonthCategory('2024-01', 'cat1', { budgeted: 1500, carryover: true });
      expect(mockActualApi.setBudgetAmount).toHaveBeenCalledWith('2024-01', 'cat1', 1500);
      expect(mockActualApi.setBudgetCarryover).toHaveBeenCalledWith('2024-01', 'cat1', true);
    });

    it('should throw error when neither budgeted nor carryover is provided', async () => {
      await expect(budget.updateMonthCategory('2024-01', 'cat1', {}))
        .rejects
        .toThrow('At least one field is required: budgeted or carryover');
    });
  });

  describe('Month Category Templates', () => {
    it('should apply the category templates for the month', async () => {
      const budget = await Budget('sync1', undefined);
      await budget.applyMonthCategoryTemplate('2024-01', 'cat1');
      expect(mockActualApi.applyCategoryTemplate).toHaveBeenCalledWith('2024-01', 'cat1');
    });

    it('should return the amount the category templates compute', async () => {
      const budget = await Budget('sync1', undefined);
      const amount = await budget.getMonthCategoryTemplateAmount('2024-01', 'cat1');
      expect(mockActualApi.getCategoryTemplateAmount).toHaveBeenCalledWith('2024-01', 'cat1');
      expect(amount).toBe(3900);
    });
  });

  describe('Accounts Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all accounts', async () => {
      runAqlQuery.mockResolvedValueOnce({
        data: [
          { id: 'acc1', name: 'Checking', offbudget: false, closed: false },
          { id: 'acc2', name: 'Savings', offbudget: false, closed: false }
        ]
      });

      const accounts = await budget.getAccounts();
      expect(accounts).toHaveLength(2);
      expect(accounts[0].id).toBe('acc1');
    });

    it('should select account_group_id so grouped accounts are identifiable', async () => {
      runAqlQuery.mockResolvedValueOnce({
        data: [
          { id: 'acc1', name: 'Checking', offbudget: false, closed: false, account_group_id: 'ag1' }
        ]
      });

      const accounts = await budget.getAccounts();

      const selectCall = mockActualApi.q.mock.results
        .map(result => result.value.select)
        .find(select => select.mock.calls.length > 0);
      expect(selectCall).toHaveBeenCalledWith(
        expect.arrayContaining(['id', 'name', 'offbudget', 'closed', 'account_group_id'])
      );
      expect(accounts[0].account_group_id).toBe('ag1');
    });

    it('should get accounts with balances when includeBalances is true', async () => {
      runAqlQuery
        .mockResolvedValueOnce({
          data: [
            { id: 'acc1', name: 'Checking', offbudget: false, closed: false },
            { id: 'acc2', name: 'Savings', offbudget: false, closed: false }
          ]
        })
        .mockResolvedValueOnce({
          data: [
            { account: 'acc1', cleared: true, total: 10000 },
            { account: 'acc1', cleared: false, total: 500 },
            { account: 'acc2', cleared: true, total: 25000 }
          ]
        });

      const accounts = await budget.getAccounts({ includeBalances: true });
      
      expect(accounts).toHaveLength(2);
      expect(accounts[0].clearedBalance).toBe(10000);
      expect(accounts[0].unclearedBalance).toBe(500);
      expect(accounts[0].workingBalance).toBe(10500);
      expect(accounts[1].clearedBalance).toBe(25000);
      expect(accounts[1].unclearedBalance).toBe(0);
      expect(accounts[1].workingBalance).toBe(25000);
    });

    it('should get the bank reported balance when includeBankBalance is true', async () => {
      runAqlQuery.mockResolvedValueOnce({
        data: [
          { id: 'acc1', name: 'Checking', offbudget: false, closed: false },
          { id: 'acc2', name: 'Brokerage', offbudget: true, closed: false }
        ]
      });
      mockActualApi.getAccounts.mockResolvedValueOnce([
        { id: 'acc1', name: 'Checking', balance_current: 10000 },
        { id: 'acc2', name: 'Brokerage', balance_current: null }
      ]);

      const accounts = await budget.getAccounts({ includeBankBalance: true });

      expect(accounts).toHaveLength(2);
      expect(accounts[0].balance_current).toBe(10000);
      expect(accounts[1].balance_current).toBeNull();
    });

    it('should not include the bank reported balance by default', async () => {
      runAqlQuery.mockResolvedValueOnce({
        data: [
          { id: 'acc1', name: 'Checking', offbudget: false, closed: false }
        ]
      });

      const accounts = await budget.getAccounts();

      expect(mockActualApi.getAccounts).not.toHaveBeenCalled();
      expect(accounts[0]).not.toHaveProperty('balance_current');
    });

    it('should exclude offbudget accounts when excludeOffbudget is true', async () => {
      runAqlQuery.mockResolvedValueOnce({
        data: [
          { id: 'acc1', name: 'Checking', offbudget: false, closed: false }
        ]
      });

      const accounts = await budget.getAccounts({ excludeOffbudget: true });
      
      expect(runAqlQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: expect.any(Function)
        })
      );
      expect(accounts).toHaveLength(1);
    });

    it('should exclude closed accounts when excludeClosed is true', async () => {
      runAqlQuery.mockResolvedValueOnce({
        data: [
          { id: 'acc1', name: 'Checking', offbudget: false, closed: false }
        ]
      });

      const accounts = await budget.getAccounts({ excludeClosed: true });
      
      expect(runAqlQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: expect.any(Function)
        })
      );
      expect(accounts).toHaveLength(1);
    });

    it('should handle accounts with zero balances', async () => {
      runAqlQuery
        .mockResolvedValueOnce({
          data: [
            { id: 'acc1', name: 'Empty Account', offbudget: false, closed: false }
          ]
        })
        .mockResolvedValueOnce({
          data: []
        });

      const accounts = await budget.getAccounts({ includeBalances: true });
      
      expect(accounts[0].clearedBalance).toBe(0);
      expect(accounts[0].unclearedBalance).toBe(0);
      expect(accounts[0].workingBalance).toBe(0);
    });

    it('should combine multiple filters', async () => {
      runAqlQuery
        .mockResolvedValueOnce({
          data: [
            { id: 'acc1', name: 'Checking', offbudget: false, closed: false }
          ]
        })
        .mockResolvedValueOnce({
          data: [
            { account: 'acc1', cleared: true, total: 10000 }
          ]
        });

      const accounts = await budget.getAccounts({ 
        includeBalances: true, 
        excludeOffbudget: true, 
        excludeClosed: true 
      });
      
      expect(accounts).toHaveLength(1);
      expect(accounts[0].clearedBalance).toBe(10000);
    });

    it('should get a specific account', async () => {
      runAqlQuery.mockResolvedValueOnce({
        data: [
          { id: 'acc1', name: 'Checking', offbudget: false, closed: false },
          { id: 'acc2', name: 'Savings', offbudget: false, closed: false }
        ]
      });

      const account = await budget.getAccount('acc1');
      expect(account.id).toBe('acc1');
    });

    it('should get account balance', async () => {
      const balance = await budget.getAccountBalance('acc1', '2024-01-15');
      expect(mockActualApi.getAccountBalance).toHaveBeenCalledWith('acc1', '2024-01-15');
      expect(balance).toBe(5000);
    });

    it('should create a new account', async () => {
      const newAccount = { name: 'Savings', type: 'savings' };
      const result = await budget.createAccount(newAccount);
      expect(mockActualApi.createAccount).toHaveBeenCalledWith(newAccount, undefined);
      expect(result.id).toBe('acc2');
    });

    it('should create a new account with initial balance', async () => {
      const newAccount = { name: 'Savings', type: 'savings' };
      const result = await budget.createAccount(newAccount, 10000);
      expect(mockActualApi.createAccount).toHaveBeenCalledWith(newAccount, 10000);
      expect(result.id).toBe('acc2');
    });

    it('should update an account', async () => {
      const updates = { name: 'Updated Checking' };
      const result = await budget.updateAccount('acc1', updates);
      expect(mockActualApi.updateAccount).toHaveBeenCalledWith('acc1', updates);
      expect(result.id).toBe('acc1');
    });

    it('should delete an account', async () => {
      await budget.deleteAccount('acc1');
      expect(mockActualApi.deleteAccount).toHaveBeenCalledWith('acc1');
    });

    it('should close an account with transfer', async () => {
      const transferOptions = { transferAccountId: 'acc2', transferCategoryId: 'cat1' };
      await budget.closeAccount('acc1', transferOptions);
      expect(mockActualApi.closeAccount).toHaveBeenCalledWith('acc1', 'acc2', 'cat1');
    });

    it('should reopen an account', async () => {
      await budget.reopenAccount('acc1');
      expect(mockActualApi.reopenAccount).toHaveBeenCalledWith('acc1');
    });

    it('should get account groups', async () => {
      const result = await budget.getAccountGroups();
      expect(mockActualApi.getAccountGroups).toHaveBeenCalled();
      expect(result).toEqual([{ id: 'ag1', name: 'Everyday Banking' }]);
    });

    it('should get a single account group by id', async () => {
      const result = await budget.getAccountGroup('ag1');
      expect(result).toEqual({ id: 'ag1', name: 'Everyday Banking' });
    });

    it('should return undefined for an unknown account group id', async () => {
      const result = await budget.getAccountGroup('nonexistent');
      expect(result).toBeUndefined();
    });

    it('should create an account group', async () => {
      await budget.createAccountGroup({ name: 'Savings' });
      expect(mockActualApi.createAccountGroup).toHaveBeenCalledWith({ name: 'Savings' });
    });

    it('should update an account group', async () => {
      await budget.updateAccountGroup('ag1', { name: 'Renamed' });
      expect(mockActualApi.updateAccountGroup).toHaveBeenCalledWith('ag1', { name: 'Renamed' });
    });

    it('should delete an account group', async () => {
      await budget.deleteAccountGroup('ag1');
      expect(mockActualApi.deleteAccountGroup).toHaveBeenCalledWith('ag1');
    });
  });

  describe('Transactions Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get transactions for an account', async () => {
      const txns = await budget.getTransactions('acc1', '2024-01-01');
      expect(mockActualApi.getTransactions).toHaveBeenCalledWith('acc1', '2024-01-01', '2024-01-15');
      expect(txns).toHaveLength(1);
    });

    it('should get transactions with custom until date', async () => {
      await budget.getTransactions('acc1', '2024-01-01', '2024-01-31');
      expect(mockActualApi.getTransactions).toHaveBeenCalledWith('acc1', '2024-01-01', '2024-01-31');
    });

    it('should add a single transaction', async () => {
      const transaction = { amount: 100, payee: 'Store' };
      const result = await budget.addTransaction('acc1', transaction);
      expect(mockActualApi.addTransactions).toHaveBeenCalledWith('acc1', [transaction], {
        learnCategories: false,
        runTransfers: false
      });
      expect(result).toBe('txn2');
    });

    it('should add transaction with options', async () => {
      const transaction = { amount: 100, payee: 'Store' };
      await budget.addTransaction('acc1', transaction, { learnCategories: true, runTransfers: true });
      expect(mockActualApi.addTransactions).toHaveBeenCalledWith('acc1', [transaction], {
        learnCategories: true,
        runTransfers: true
      });
    });

    it('should add multiple transactions', async () => {
      const transactions = [
        { amount: 100, payee: 'Store1' },
        { amount: 200, payee: 'Store2' }
      ];
      const result = await budget.addTransactions('acc1', transactions);
      expect(mockActualApi.addTransactions).toHaveBeenCalledWith('acc1', transactions, {
        learnCategories: false,
        runTransfers: false
      });
    });

    it('should import transactions with default options', async () => {
      const transactions = [{ amount: 100 }];
      await budget.importTransactions('acc1', transactions);
      expect(mockActualApi.importTransactions).toHaveBeenCalledWith('acc1', transactions, {
        defaultCleared: true,
        dryRun: false,
        reimportDeleted: false,
        payeeNameNormalization: 'title-case',
      });
    });

    it('should import transactions with explicit options', async () => {
      const transactions = [{ amount: 100 }];
      const options = {
        defaultCleared: false,
        dryRun: true,
        reimportDeleted: true,
        payeeNameNormalization: 'original',
      };

      await budget.importTransactions('acc1', transactions, options);

      expect(mockActualApi.importTransactions).toHaveBeenCalledWith('acc1', transactions, options);
    });

    it('should forward payeeNameNormalization when it is the only option supplied', async () => {
      const transactions = [{ amount: 100 }];

      await budget.importTransactions('acc1', transactions, { payeeNameNormalization: 'original' });

      expect(mockActualApi.importTransactions).toHaveBeenCalledWith('acc1', transactions, {
        defaultCleared: true,
        dryRun: false,
        reimportDeleted: false,
        payeeNameNormalization: 'original',
      });
    });

    it('should update a transaction', async () => {
      const updates = { amount: 150, payee: 'Updated Store' };
      const result = await budget.updateTransaction('txn1', updates);
      expect(mockActualApi.updateTransaction).toHaveBeenCalledWith('txn1', {
        ...updates,
        id: 'txn1'
      });
    });

    it('should delete a transaction', async () => {
      await budget.deleteTransaction('txn1');
      expect(mockActualApi.deleteTransaction).toHaveBeenCalledWith('txn1');
    });

    it('should delete multiple transactions', async () => {
      const transactionIds = ['txn1', 'txn2', 'txn3'];
      await budget.deleteTransactions(transactionIds);
      expect(mockActualApi.batchBudgetUpdates).toHaveBeenCalled();
    });

    it('should handle empty transaction array for deletion', async () => {
      await budget.deleteTransactions([]);
      expect(mockActualApi.batchBudgetUpdates).toHaveBeenCalled();
    });

    it('should merge two transactions', async () => {
      const result = await budget.mergeTransactions(['txn1', 'txn2']);
      expect(mockActualApi.mergeTransactions).toHaveBeenCalledWith(['txn1', 'txn2']);
      expect(result).toBe('txn1');
    });
  });

  describe('Categories Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all categories', async () => {
      const categories = await budget.getCategories();
      expect(mockActualApi.getCategories).toHaveBeenCalledWith({ hidden: undefined });
      expect(categories).toHaveLength(1);
      expect(categories[0].id).toBe('cat1');
    });

    it('should get hidden categories when hidden=true', async () => {
      await budget.getCategories({ hidden: true });
      expect(mockActualApi.getCategories).toHaveBeenCalledWith({ hidden: true });
    });

    it('should get visible categories when hidden=false', async () => {
      await budget.getCategories({ hidden: false });
      expect(mockActualApi.getCategories).toHaveBeenCalledWith({ hidden: false });
    });

    it('should get a specific category', async () => {
      const category = await budget.getCategory('cat1');
      expect(category.id).toBe('cat1');
    });

    it('should create a new category', async () => {
      const newCategory = { name: 'Entertainment' };
      const result = await budget.createCategory(newCategory);
      expect(mockActualApi.createCategory).toHaveBeenCalledWith(newCategory);
      expect(result.id).toBe('cat2');
    });

    it('should update a category', async () => {
      const updates = { name: 'Food & Groceries' };
      const result = await budget.updateCategory('cat1', updates);
      expect(mockActualApi.updateCategory).toHaveBeenCalledWith('cat1', updates);
    });

    it('should delete a category', async () => {
      const transferOptions = { transferCategoryId: 'cat2' };
      await budget.deleteCategory('cat1', transferOptions);
      expect(mockActualApi.deleteCategory).toHaveBeenCalledWith('cat1', 'cat2');
    });
  });

  describe('Category Groups Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all category groups', async () => {
      const groups = await budget.getCategoryGroups();
      expect(mockActualApi.getCategoryGroups).toHaveBeenCalledWith({ hidden: undefined });
      expect(groups).toHaveLength(1);
      expect(groups[0].id).toBe('cg1');
    });

    it('should get hidden category groups when hidden=true', async () => {
      await budget.getCategoryGroups({ hidden: true });
      expect(mockActualApi.getCategoryGroups).toHaveBeenCalledWith({ hidden: true });
    });

    it('should create a new category group', async () => {
      const newGroup = { name: 'Bills' };
      const result = await budget.createCategoryGroup(newGroup);
      expect(mockActualApi.createCategoryGroup).toHaveBeenCalledWith(newGroup);
      expect(result.id).toBe('cg2');
    });

    it('should update a category group', async () => {
      const updates = { name: 'Essential Bills' };
      const result = await budget.updateCategoryGroup('cg1', updates);
      expect(mockActualApi.updateCategoryGroup).toHaveBeenCalledWith('cg1', updates);
    });

    it('should delete a category group', async () => {
      const transferOptions = { transferCategoryId: 'cat1' };
      await budget.deleteCategoryGroup('cg1', transferOptions);
      expect(mockActualApi.deleteCategoryGroup).toHaveBeenCalledWith('cg1', 'cat1');
    });
  });

  describe('Payees Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all payees', async () => {
      const payees = await budget.getPayees();
      expect(payees).toHaveLength(1);
      expect(payees[0].id).toBe('payee1');
    });

    it('should get common payees', async () => {
      mockActualApi.getCommonPayees = jest.fn().mockResolvedValue([
        { id: 'transfer-payee1', name: 'Transfer: Checking', transfer_acct: 'acc1' }
      ]);
      const payees = await budget.getCommonPayees();
      expect(mockActualApi.getCommonPayees).toHaveBeenCalled();
      expect(payees[0].transfer_acct).toBe('acc1');
    });

    it('should create a new payee', async () => {
      const newPayee = { name: 'Walmart' };
      const result = await budget.createPayee(newPayee);
      expect(mockActualApi.createPayee).toHaveBeenCalledWith(newPayee);
      expect(result.id).toBe('payee2');
    });

    it('should update a payee', async () => {
      const updates = { name: 'Amazon Prime Video' };
      const result = await budget.updatePayee('payee1', updates);
      expect(mockActualApi.updatePayee).toHaveBeenCalledWith('payee1', updates);
    });

    it('should delete a payee', async () => {
      await budget.deletePayee('payee1');
      expect(mockActualApi.deletePayee).toHaveBeenCalledWith('payee1');
    });

    it('should merge payees', async () => {
      mockActualApi.mergePayees = jest.fn().mockResolvedValue(undefined);
      await budget.mergePayees('payee1', ['payee2']);
      expect(mockActualApi.mergePayees).toHaveBeenCalledWith('payee1', ['payee2']);
    });
  });

  describe('Category Transfers', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should add category transfer with from category', async () => {
      await budget.addCategoryTransfer('2024-01', {
        fromCategoryId: 'cat1',
        amount: 100
      });
      expect(mockActualApi.setBudgetAmount).toHaveBeenCalled();
    });

    it('should add category transfer with to category', async () => {
      await budget.addCategoryTransfer('2024-01', {
        toCategoryId: 'cat1',
        amount: 100
      });
      expect(mockActualApi.setBudgetAmount).toHaveBeenCalled();
    });

    it('should add category transfer with both categories', async () => {
      await budget.addCategoryTransfer('2024-01', {
        fromCategoryId: 'cat1',
        toCategoryId: 'cat2',
        amount: 100
      });
      expect(mockActualApi.setBudgetAmount).toHaveBeenCalledTimes(2);
    });

    it('should throw error when no category id is provided', async () => {
      await expect(budget.addCategoryTransfer('2024-01', { amount: 100 }))
        .rejects
        .toThrow('At least one category id is required, either fromCategoryId or toCategoryId');
    });

    it('should throw error when amount is not provided', async () => {
      await expect(budget.addCategoryTransfer('2024-01', { fromCategoryId: 'cat1' }))
        .rejects
        .toThrow('Amount is required');
    });

    it('should throw error when source category not found', async () => {
      mockActualApi.getBudgetMonth.mockResolvedValueOnce({
        categoryGroups: [{ id: 'cg1', categories: [] }]
      });
      await expect(budget.addCategoryTransfer('2024-01', {
        fromCategoryId: 'nonexistent',
        amount: 100
      }))
        .rejects
        .toThrow('Source category not found: nonexistent');
    });

    it('should throw error when destination category not found', async () => {
      mockActualApi.getBudgetMonth.mockResolvedValueOnce({
        categoryGroups: [{ id: 'cg1', categories: [] }]
      });
      await expect(budget.addCategoryTransfer('2024-01', {
        toCategoryId: 'nonexistent',
        amount: 100
      }))
        .rejects
        .toThrow('Destination category not found: nonexistent');
    });
  });

  describe('Budget Hold Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should hold budget for next month', async () => {
      await budget.holdBudgetForNextMonth('2024-01', 500);
      expect(mockActualApi.holdBudgetForNextMonth).toHaveBeenCalledWith('2024-01', 500);
    });

    it('should reset budget hold', async () => {
      await budget.resetBudgetHold('2024-01');
      expect(mockActualApi.resetBudgetHold).toHaveBeenCalledWith('2024-01');
    });
  });

  describe('Bank Sync', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should run bank sync without account id', async () => {
      await budget.runBankSync();
      expect(mockActualApi.runBankSync).toHaveBeenCalledWith(undefined);
    });

    it('should run bank sync with account id', async () => {
      await budget.runBankSync('acc1');
      expect(mockActualApi.runBankSync).toHaveBeenCalledWith({ accountId: 'acc1' });
    });
  });

  describe('Rules Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all rules', async () => {
      const rules = await budget.getRules();
      expect(rules).toHaveLength(1);
      expect(rules[0].id).toBe('rule1');
    });

    it('should get payee rules', async () => {
      const rules = await budget.getPayeeRules('payee1');
      expect(mockActualApi.getPayeeRules).toHaveBeenCalledWith('payee1');
      expect(rules).toHaveLength(1);
    });

    it('should create a new rule', async () => {
      const newRule = { description: 'New Rule' };
      const result = await budget.createRule(newRule);
      expect(mockActualApi.createRule).toHaveBeenCalledWith(newRule);
      expect(result.id).toBe('rule2');
    });

    it('should update a rule', async () => {
      const updates = { id: 'rule1', description: 'Updated Rule' };
      const result = await budget.updateRule(updates);
      expect(mockActualApi.updateRule).toHaveBeenCalledWith(updates);
    });

    it('should delete a rule', async () => {
      await budget.deleteRule('rule1');
      expect(mockActualApi.deleteRule).toHaveBeenCalledWith('rule1');
    });
  });

  describe('Schedules Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all schedules', async () => {
      const schedules = await budget.getSchedules();
      expect(mockActualApi.getSchedules).toHaveBeenCalled();
      expect(schedules).toHaveLength(1);
      expect(schedules[0].id).toBe('schedule1');
    });

    it('should get a specific schedule', async () => {
      const schedule = await budget.getSchedule('schedule1');
      expect(schedule.id).toBe('schedule1');
      expect(schedule.name).toBe('Monthly Rent');
    });

    it('should return undefined for non-existent schedule', async () => {
      const schedule = await budget.getSchedule('nonexistent');
      expect(schedule).toBeUndefined();
    });

    it('should create a new schedule', async () => {
      const newSchedule = {
        name: 'Weekly Groceries',
        amount: -50000,
        date: { frequency: 'weekly', start: '2024-01-01', endMode: 'never' }
      };
      const result = await budget.createSchedule(newSchedule);
      expect(mockActualApi.createSchedule).toHaveBeenCalledWith(newSchedule);
      expect(result).toBe('schedule2');
    });

    it('should update a schedule', async () => {
      const updates = { name: 'Updated Monthly Rent', amount: -160000 };
      const result = await budget.updateSchedule('schedule1', updates);
      expect(mockActualApi.updateSchedule).toHaveBeenCalledWith('schedule1', updates, undefined);
      expect(result.id).toBe('schedule1');
      expect(result.name).toBe('Updated Rent');
    });

    it('should update a schedule with resetNextDate', async () => {
      const updates = { name: 'Updated Monthly Rent', amount: -160000 };
      await budget.updateSchedule('schedule1', updates, true);
      expect(mockActualApi.updateSchedule).toHaveBeenCalledWith('schedule1', updates, true);
    });

    it('should delete a schedule', async () => {
      await budget.deleteSchedule('schedule1');
      expect(mockActualApi.deleteSchedule).toHaveBeenCalledWith('schedule1');
    });
  });

  describe('Budgets Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all budgets', async () => {
      const budgets = await budget.getBudgets();
      expect(budgets).toHaveLength(1);
      expect(budgets[0].id).toBe('budget1');
    });

    it('should get budget preferences', async () => {
      const preferences = await budget.getPreferences();
      expect(mockActualApi.getPreferences).toHaveBeenCalled();
      expect(preferences).toEqual({
        dateFormat: 'MM/dd/yyyy',
        numberFormat: 'comma-dot',
      });
    });

    it('should set a preference', async () => {
      await budget.setPreference('dateFormat', 'dd/MM/yyyy');
      expect(mockActualApi.setPreference).toHaveBeenCalledWith('dateFormat', 'dd/MM/yyyy');
    });

    it('should propagate errors from getPreferences', async () => {
      mockActualApi.getPreferences.mockRejectedValueOnce(new Error('No budget file is open'));
      await expect(budget.getPreferences()).rejects.toThrow('No budget file is open');
    });
  });

  describe('Data Import', () => {
    beforeEach(() => {
      mockActualApi.importBudget = jest.fn().mockResolvedValue({ id: 'My-Finances-5e3e565' });
      mockActualApi.getBudgets.mockResolvedValue([
        {
          id: 'My-Finances-5e3e565',
          cloudFileId: '4dc8876b-e7e4-4e5c-ab69-8215242c279c',
          groupId: 'a232c399-e28c-4a51-96be-d1183129d1f9',
          name: 'Actual Bench Test'
        }
      ]);
    });

    it('should import the budget and return its new sync id', async () => {
      const fileBuffer = Buffer.from([1, 2, 3]);

      const result = await importBudgetData(fileBuffer, { type: 'actual' });

      expect(mockActualApi.importBudget).toHaveBeenCalledWith(fileBuffer, {
        type: 'actual',
        filename: undefined
      });
      expect(result).toEqual({
        id: 'My-Finances-5e3e565',
        syncId: 'a232c399-e28c-4a51-96be-d1183129d1f9',
        name: 'Actual Bench Test'
      });
    });

    it('should default the type to actual', async () => {
      await importBudgetData(Buffer.from([1, 2, 3]));

      expect(mockActualApi.importBudget).toHaveBeenCalledWith(expect.any(Buffer), {
        type: 'actual',
        filename: undefined
      });
    });

    it('should forward the type and filename for YNAB imports', async () => {
      await importBudgetData(Buffer.from([1, 2, 3]), { type: 'ynab5', filename: 'budget.json' });

      expect(mockActualApi.importBudget).toHaveBeenCalledWith(expect.any(Buffer), {
        type: 'ynab5',
        filename: 'budget.json'
      });
    });

    it('should fail when the imported budget has no sync id, meaning the upload did not reach the server', async () => {
      mockActualApi.getBudgets.mockResolvedValue([
        { id: 'My-Finances-5e3e565', name: 'Actual Bench Test' }
      ]);

      await expect(importBudgetData(Buffer.from([1, 2, 3]), { type: 'actual' }))
        .rejects
        .toThrow('could not be uploaded to the Actual server');
    });

    it('should fail when the imported budget is missing from the budget list', async () => {
      mockActualApi.getBudgets.mockResolvedValue([]);

      await expect(importBudgetData(Buffer.from([1, 2, 3]), { type: 'actual' }))
        .rejects
        .toThrow('could not be uploaded to the Actual server');
    });

    it('should ignore remote entries, which carry no id, when resolving the imported budget', async () => {
      mockActualApi.getBudgets.mockResolvedValue([
        {
          cloudFileId: '4dc8876b-e7e4-4e5c-ab69-8215242c279c',
          state: 'remote',
          groupId: 'a232c399-e28c-4a51-96be-d1183129d1f9',
          name: 'Actual Bench Test'
        }
      ]);

      await expect(importBudgetData(Buffer.from([1, 2, 3]), { type: 'actual' }))
        .rejects
        .toThrow('could not be uploaded to the Actual server');
    });

    it('should propagate import failures from the official API', async () => {
      mockActualApi.importBudget.mockRejectedValueOnce(
        new Error('Error importing budget: not-zip-file')
      );

      await expect(importBudgetData(Buffer.from([1, 2, 3]), { type: 'actual' }))
        .rejects
        .toThrow('Error importing budget: not-zip-file');
    });

    it('should clear the cached sync id map so a stale entry cannot resolve the wrong budget', async () => {
      // Populate the cache by loading a budget, then import and confirm the next call
      // re-downloads instead of reusing the cached budget id
      await Budget('sync1', undefined);
      mockActualApi.downloadBudget.mockClear();

      await Budget('sync1', undefined);
      expect(mockActualApi.downloadBudget).not.toHaveBeenCalled();

      await importBudgetData(Buffer.from([1, 2, 3]), { type: 'actual' });

      await Budget('sync1', undefined);
      expect(mockActualApi.downloadBudget).toHaveBeenCalledWith('sync1');
    });
  });

  describe('Data Export', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should export budget data as zip via the official API', async () => {
      const result = await budget.exportData('sync1');
      expect(mockActualApi.exportBudget).toHaveBeenCalled();
      expect(result.fileName).toContain('.zip');
      expect(Buffer.isBuffer(result.fileBuffer)).toBe(true);
      expect(result.fileBuffer.equals(Buffer.from([1, 2, 3]))).toBe(true);
    });

    it('should throw error when budget not found for sync id', async () => {
      mockActualApi.getBudgets.mockResolvedValueOnce([]);
      await expect(budget.exportData('nonexistent'))
        .rejects
        .toThrow('Budget not found for budget sync id nonexistent');
    });

    it('should not export when the budget cannot be resolved', async () => {
      mockActualApi.getBudgets.mockResolvedValueOnce([]);
      await expect(budget.exportData('nonexistent')).rejects.toThrow();
      expect(mockActualApi.exportBudget).not.toHaveBeenCalled();
    });

    it('should propagate export failures from the official API', async () => {
      mockActualApi.exportBudget.mockRejectedValueOnce(
        new Error('Error exporting budget: internal-error')
      );
      await expect(budget.exportData('sync1'))
        .rejects
        .toThrow('Error exporting budget: internal-error');
    });

    it('should generate correct zip filename with date and budget name', async () => {
      const result = await budget.exportData('sync1');
      expect(result.fileName).toMatch(/\d{4}-\d{2}-\d{2}-Personal Budget\.zip/);
    });
  });

  describe('Tags Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get all tags', async () => {
      const tags = await budget.getTags();
      expect(tags).toHaveLength(1);
      expect(tags[0].id).toBe('tag1');
    });

    it('should create a new tag', async () => {
      const newTag = { tag: 'newtag' };
      const result = await budget.createTag(newTag);

      expect(mockActualApi.createTag).toHaveBeenCalledWith(newTag);
      expect(result.id).toBe('tag2');
    });

    it('should update a tag', async () => {
      const updates = { tag: 'updated' };
      const result = await budget.updateTag('tag1', updates);

      expect(mockActualApi.updateTag).toHaveBeenCalledWith('tag1', updates);
      expect(result.id).toBe('tag1');
    });

    it('should delete a tag', async () => {
      await budget.deleteTag('tag1');

      expect(mockActualApi.deleteTag).toHaveBeenCalledWith('tag1');
    });
  });

  describe('Notes Management', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should get category notes', async () => {
      mockActualApi.getNote.mockResolvedValueOnce({ id: 'cat1', note: 'Category note' });

      const result = await budget.getCategoryNotes('cat1');

      expect(mockActualApi.getNote).toHaveBeenCalledWith('cat1');
      expect(result).toBe('Category note');
    });

    it('should get account notes', async () => {
      mockActualApi.getNote.mockResolvedValueOnce({ id: 'account-acc1', note: 'Account note' });

      const result = await budget.getAccountNotes('acc1');

      expect(mockActualApi.getNote).toHaveBeenCalledWith('account-acc1');
      expect(result).toBe('Account note');
    });

    it('should get budget month notes', async () => {
      mockActualApi.getNote.mockResolvedValueOnce({ id: 'budget-2024-01', note: 'Month note' });

      const result = await budget.getBudgetMonthNotes('2024-01');

      expect(mockActualApi.getNote).toHaveBeenCalledWith('budget-2024-01');
      expect(result).toBe('Month note');
    });

    it('should get schedule notes', async () => {
      mockActualApi.getNote.mockResolvedValueOnce({ id: 'schedule-sch1', note: 'Schedule note' });

      const result = await budget.getScheduleNotes('sch1');

      expect(mockActualApi.getNote).toHaveBeenCalledWith('schedule-sch1');
      expect(result).toBe('Schedule note');
    });

    it('should set schedule notes', async () => {
      await budget.setScheduleNotes('sch1', 'Schedule note');

      expect(mockActualApi.updateNote).toHaveBeenCalledWith('schedule-sch1', 'Schedule note');
    });

    it('should return null when note not found', async () => {
      mockActualApi.getNote.mockResolvedValueOnce(null);

      const result = await budget.getCategoryNotes('cat1');

      expect(result).toBeNull();
    });
  });

  describe('Shutdown', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should shutdown the budget', async () => {
      await budget.shutdown();
      expect(mockActualApi.shutdown).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    let budget;

    beforeEach(async () => {
      budget = await Budget('sync1', undefined);
    });

    it('should propagate API errors', async () => {
      const error = new Error('API Error');
      runAqlQuery.mockRejectedValueOnce(error);
      await expect(budget.getAccounts()).rejects.toThrow('API Error');
    });

    it('should handle missing transaction responses', async () => {
      mockActualApi.addTransactions.mockResolvedValueOnce(null);
      const result = await budget.addTransaction('acc1', { amount: 100 });
      expect(result).toBeNull();
    });

    it('should handle empty transaction array responses', async () => {
      mockActualApi.addTransactions.mockResolvedValueOnce([]);
      const result = await budget.addTransaction('acc1', { amount: 100 });
      expect(result).toEqual([]);
    });
  });

  describe('Automations, dashboards and batch updates', () => {
    let budget;

    beforeEach(async () => {
      Object.assign(mockActualApi, {
        getDashboardPages: jest.fn().mockResolvedValue([{ id: 'p1' }]),
        getDashboardWidgets: jest.fn().mockResolvedValue([{ id: 'w1' }]),
        renameDashboardPage: jest.fn(),
        deleteDashboardPage: jest.fn(),
        updateDashboardWidget: jest.fn(),
        getBudgetMonths: jest.fn().mockResolvedValue(['2027-01']),
        getCategories: jest.fn().mockResolvedValue([{ id: 'cat1' }, { id: 'inc1', is_income: true }]),
      });
      getActualApiClient.mockResolvedValue(mockActualApi);
      budget = await Budget('sync-id');
    });

    it('should report 501 when the library lacks automations', async () => {
      await expect(budget.getCategoryAutomations('cat1')).rejects.toMatchObject({ status: 501 });
    });

    it('should call the library automations when available', async () => {
      mockActualApi.getCategoryAutomations = jest.fn().mockResolvedValue([]);
      await budget.getCategoryAutomations('cat1');
      expect(mockActualApi.getCategoryAutomations).toHaveBeenCalledWith('cat1');
    });

    it('should not write to unknown dashboard pages or widgets', async () => {
      await expect(budget.renameDashboardPage('nope', 'x')).rejects.toMatchObject({ status: 404 });
      await expect(budget.updateDashboardWidget({ id: 'nope' })).rejects.toMatchObject({ status: 404 });
      expect(mockActualApi.renameDashboardPage).not.toHaveBeenCalled();
      expect(mockActualApi.updateDashboardWidget).not.toHaveBeenCalled();
    });

    it('should not delete the last dashboard page', async () => {
      await expect(budget.deleteDashboardPage('p1')).rejects.toMatchObject({ status: 400 });
      expect(mockActualApi.deleteDashboardPage).not.toHaveBeenCalled();
    });

    it('should apply batch updates', async () => {
      await budget.batchUpdateMonthCategories([{ month: '2027-01', categoryId: 'cat1', budgeted: 5 }]);
      expect(mockActualApi.setBudgetAmount).toHaveBeenCalledWith('2027-01', 'cat1', 5);
    });

    it.each([
      [{ month: '2000-01', categoryId: 'cat1', budgeted: 1 }, 404],
      [{ month: '2027-01', categoryId: 'nope', budgeted: 1 }, 404],
      [{ month: '2027-01', categoryId: 'inc1', carryover: true }, 400],
    ])('should write nothing when the batch contains %o', async (badUpdate, status) => {
      const updates = [{ month: '2027-01', categoryId: 'cat1', budgeted: 5 }, badUpdate];
      await expect(budget.batchUpdateMonthCategories(updates)).rejects.toMatchObject({ status });
      expect(mockActualApi.setBudgetAmount).not.toHaveBeenCalled();
    });
  });
});
