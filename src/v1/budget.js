
const { currentLocalDate, formatDateToISOString, listSubDirectories, getFileContent } = require('../utils/utils');
const { getActualApiClient, getActualDataDir, runAqlQuery } = require('./actual-client-provider');

const fs = require('fs');
const path = require('path');

let syncIdToBudgetId = {};

function clearSyncIdToBudgetIdCache() {
  syncIdToBudgetId = {};
}

async function importBudgetData(fileBuffer, { type = 'actual', filename } = {}) {
  const actualApi = await getActualApiClient();

  const { id } = await actualApi.importBudget(fileBuffer, { type, filename });

  // The imported budget gets a new sync id, so any cached entry for it is now stale
  clearSyncIdToBudgetIdCache();

  // The library swallows upload failures, leaving the budget on disk with no sync id and
  // unreachable from every other endpoint, so treat that as a failed import
  const importedBudget = (await actualApi.getBudgets() || []).find(budget => budget.id === id && budget.groupId);
  if (!importedBudget) {
    throw new Error('The budget was imported but could not be uploaded to the Actual server, so it has no sync id and is not reachable. Check the Actual Server connection and retry the import, retrying replaces the incomplete copy');
  }

  return {
    id,
    syncId: importedBudget.groupId,
    name: importedBudget.name
  };
}

async function Budget(budgetSyncId, budgetEncryptionPassword) {
  const actualApi = await getActualApiClient();
  if (budgetSyncId in syncIdToBudgetId) {
    if (budgetEncryptionPassword) {
      await actualApi.downloadBudget(budgetSyncId, {
        password: budgetEncryptionPassword
      });
    } else {
      await actualApi.loadBudget(syncIdToBudgetId[budgetSyncId]);
      await actualApi.sync();
    }
  } else {
    if (budgetEncryptionPassword) {
      await actualApi.downloadBudget(budgetSyncId, {
        password: budgetEncryptionPassword
      });
    } else {
      await actualApi.downloadBudget(budgetSyncId);
    }
    refreshSincIdToBudgetIdMap();
  }

  async function getMonths() {
    return actualApi.getBudgetMonths();
  }

  async function getMonth(month) {
    return actualApi.getBudgetMonth(month);
  }

  async function getMonthCategories(month) {
    const budgetMonth = await getMonth(month);
    const categories = [];
    budgetMonth.categoryGroups.forEach((categoryGroup) => categories.push(...categoryGroup.categories));
    return categories;
  }

  async function getMonthCategory(month, categoryId) {
    const categories = await getMonthCategories(month);
    return categories.find((category) => categoryId == category.id);
  }

  async function updateMonthCategory(month, categoryId, { budgeted, carryover }) {
    if (budgeted === undefined && carryover === undefined) {
          throw new Error('At least one field is required: budgeted or carryover');
    }
    if (budgeted !== undefined) {
      await actualApi.setBudgetAmount(month, categoryId, budgeted);
    }
    if (carryover !== undefined) {
      await actualApi.setBudgetCarryover(month, categoryId, carryover);
    }
  }

  async function applyMonthCategoryTemplate(month, categoryId) {
    await actualApi.applyCategoryTemplate(month, categoryId);
  }

  async function getMonthCategoryTemplateAmount(month, categoryId) {
    return await actualApi.getCategoryTemplateAmount(month, categoryId);
  }

  async function getMonthCategoryGroups(month) {
    const budgetMonth = await actualApi.getBudgetMonth(month);
    const categoryGroups = [];
    budgetMonth.categoryGroups.forEach((categoryGroup) => categoryGroups.push(categoryGroup));
    return categoryGroups;
  }

  async function getMonthCategoryGroup(month, categoryGroupId) {
    const categoryGroups = await getMonthCategoryGroups(month);
    return categoryGroups.find((categoryGroup) => categoryGroupId == categoryGroup.id);
  }

  async function getAccounts({ includeBalances = false, includeBankBalance = false, excludeOffbudget = false, excludeClosed = false } = {}) {
    const filter = {};
    if (excludeOffbudget) filter.offbudget = false;
    if (excludeClosed) filter.closed = false;

    const accounts = (await runAqlQuery(
      actualApi.q('accounts')
        .select(['id', 'name', 'offbudget', 'closed', 'account_group_id'])
        .filter(filter)
    ))?.data || [];

    if(includeBalances) {
      const balanceData = await runAqlQuery(
        actualApi.q('transactions')
          .groupBy(['account', 'cleared'])
          .select([
            'account',
            'cleared',
            { total: { $sum: '$amount' } }
          ])
      );

      const clearedBalances = new Map();
      const unclearedBalances = new Map();

      (balanceData?.data || []).forEach(row => {
        if (row.cleared) {
          clearedBalances.set(row.account, row.total);
        } else {
          unclearedBalances.set(row.account, row.total);
        }
      });

      accounts.forEach(account => {
        account.clearedBalance = clearedBalances.get(account.id) || 0;
        account.unclearedBalance = unclearedBalances.get(account.id) || 0;
        account.workingBalance = account.clearedBalance + account.unclearedBalance;
      });
    }

    if(includeBankBalance) {
      // The AQL accounts schema has no balance field, so the balance the bank last reported
      // is only reachable through the official api call
      const bankBalances = new Map();

      ((await actualApi.getAccounts()) || []).forEach(account => {
        bankBalances.set(account.id, account.balance_current ?? null);
      });

      accounts.forEach(account => {
        account.balance_current = bankBalances.get(account.id) ?? null;
      });
    }

    return accounts;
  }

  async function getAccount(accountId) {
    const accounts = await getAccounts();
    return accounts.find((account) => accountId == account.id);
  }
                                                                                                
  async function getAccountBalance(accountId, cutoffDate) {                                               
    return actualApi.getAccountBalance(accountId, cutoffDate);                                                       
  } 

  async function createAccount(account, initialBalance) {
    return actualApi.createAccount(account, initialBalance);
  }

  async function updateAccount(accountId, account) {
    return actualApi.updateAccount(accountId, account);
  }

  async function deleteAccount(accountId) {
    return actualApi.deleteAccount(accountId);
  }

  async function closeAccount(accountId, {transferAccountId, transferCategoryId}) {
    return actualApi.closeAccount(accountId, transferAccountId, transferCategoryId);
  }

  async function reopenAccount(accountId) {
    return actualApi.reopenAccount(accountId);
  }

  async function getAccountGroups() {
    return actualApi.getAccountGroups();
  }

  async function getAccountGroup(accountGroupId) {
    const accountGroups = await getAccountGroups();
    return accountGroups.find((accountGroup) => accountGroupId == accountGroup.id);
  }

  async function createAccountGroup(accountGroup) {
    return actualApi.createAccountGroup(accountGroup);
  }

  async function updateAccountGroup(accountGroupId, accountGroup) {
    return actualApi.updateAccountGroup(accountGroupId, accountGroup);
  }

  async function deleteAccountGroup(accountGroupId) {
    return actualApi.deleteAccountGroup(accountGroupId);
  }

  async function getTransactions(accountId, sinceDate, optionalUntilDate) {
    const untilDate = optionalUntilDate || formatDateToISOString(currentLocalDate());
    return actualApi.getTransactions(accountId, sinceDate, untilDate);
  }

  async function addTransaction(accountId, transaction, { learnCategories = false, runTransfers = false } = {}) {
    const transactionIds = await addTransactions(accountId, [transaction], {learnCategories, runTransfers});
    if (transactionIds && Array.isArray(transactionIds) && transactionIds.length > 0) {
      return transactionIds[0];
    }
    return transactionIds;
  }

  async function addTransactions(accountId, transactions, { learnCategories = false, runTransfers = false } = {}) {
    return actualApi.addTransactions(accountId, transactions, {learnCategories, runTransfers});
  }

  async function importTransactions(accountId, transactions, {
    defaultCleared = true,
    dryRun = false,
    reimportDeleted = false,
    payeeNameNormalization = 'title-case',
  } = {}) {
    return actualApi.importTransactions(accountId, transactions, {
      defaultCleared,
      dryRun,
      reimportDeleted,
      payeeNameNormalization,
    });
  }

  async function updateTransaction(transactionId, transaction) {
    return actualApi.updateTransaction(transactionId, {...transaction, id: transactionId});
  }

  async function mergeTransactions(transactionIds) {
    return actualApi.mergeTransactions(transactionIds);
  }

  async function deleteTransaction(transactionId) {
    return actualApi.deleteTransaction(transactionId);
  }

  async function deleteTransactions(transactionIds = []) {
    return actualApi.batchBudgetUpdates(async () => {
      for (const transactionId of transactionIds) {
        await actualApi.deleteTransaction(transactionId);
      }
    });
  }

  async function getCategories({ hidden } = {}) {
    return actualApi.getCategories({ hidden });
  }

  async function getCategory(categoryId) {
    const categories = await getCategories();
    return categories.find((category) => categoryId == category.id);
  }

  async function createCategory(category) {
    return actualApi.createCategory(category);
  }

  async function updateCategory(categoryId, category) {
    return actualApi.updateCategory(categoryId, category);
  }

  async function deleteCategory(categoryId, {transferCategoryId}) {
    return actualApi.deleteCategory(categoryId, transferCategoryId);
  }

  async function getCategoryGroups({ hidden } = {}) {
    return actualApi.getCategoryGroups({ hidden });
  }

  async function createCategoryGroup(categoryGroup) {
    return actualApi.createCategoryGroup(categoryGroup);
  }

  async function updateCategoryGroup(categoryGroupId, categoryGroup) {
    return actualApi.updateCategoryGroup(categoryGroupId, categoryGroup);
  }

  async function deleteCategoryGroup(categoryGroupId, {transferCategoryId}) {
    return actualApi.deleteCategoryGroup(categoryGroupId, transferCategoryId);
  }

  async function getPayees() {
    return actualApi.getPayees();
  }

  async function getCommonPayees() {
    return actualApi.getCommonPayees();
  }

  async function createPayee(payee) {
    return actualApi.createPayee(payee);
  }

  async function updatePayee(payeeId, payee) {
    return actualApi.updatePayee(payeeId, payee);
  }

  async function deletePayee(payeeId) {
    return actualApi.deletePayee(payeeId);
  }

  async function mergePayees(targetId, mergeIds) {
    return actualApi.mergePayees(targetId, mergeIds);
  }

  async function addCategoryTransfer(month, {fromCategoryId, toCategoryId, amount}) {
    if (!(fromCategoryId || toCategoryId)) {
      throw new Error('At least one category id is required, either fromCategoryId or toCategoryId');
    }
    if (amount === undefined) {
      throw new Error('Amount is required');
    }

    if (fromCategoryId) {
      const fromMonthCategory = await getMonthCategory(month, fromCategoryId);
      if (!fromMonthCategory) {
        throw new Error(`Source category not found: ${fromCategoryId}`);
      }
      updateMonthCategory(month, fromCategoryId, { budgeted: fromMonthCategory.budgeted - amount });
    }
    if (toCategoryId) {
      const toMonthCategory = await getMonthCategory(month, toCategoryId);
      if (!toMonthCategory) {
        throw new Error(`Destination category not found: ${toCategoryId}`);
      }
      updateMonthCategory(month, toCategoryId, { budgeted: toMonthCategory.budgeted + amount });
    }
  }

  async function holdBudgetForNextMonth(month, amount) {
      return actualApi.holdBudgetForNextMonth(month, amount);
  }

  async function resetBudgetHold(month) {
    return actualApi.resetBudgetHold(month);
  }

  async function runBankSync(accountId) {
    let bankSyncArgs = undefined;
    if (accountId) {
      bankSyncArgs = {
        accountId
      };
    }
    return actualApi.runBankSync(bankSyncArgs);
  }

  async function getRules() {
    return actualApi.getRules();
  }

  async function getPayeeRules(payeeId) {
    return actualApi.getPayeeRules(payeeId);
  }

  async function createRule(rule) {
    return actualApi.createRule(rule);
  }

  async function updateRule(rule) {
    return actualApi.updateRule(rule);
  }

  async function deleteRule(ruleId) {
    return actualApi.deleteRule(ruleId);
  }

  async function getSchedules() {
    return actualApi.getSchedules();
  }

  async function getSchedule(scheduleId) {
    const schedules = await getSchedules();
    return schedules.find((schedule) => scheduleId == schedule.id);
  }

  async function createSchedule(schedule) {
    return actualApi.createSchedule(schedule);
  }

  async function updateSchedule(scheduleId, schedule, resetNextDate) {
    return actualApi.updateSchedule(scheduleId, schedule, resetNextDate);
  }

  async function deleteSchedule(scheduleId) {
    return actualApi.deleteSchedule(scheduleId);
  }

  async function getBudgets() {
    return actualApi.getBudgets();
  }

  async function getServerVersion() {
    return actualApi.getServerVersion();
  }

  async function getPreferences() {
    return actualApi.getPreferences();
  }

  async function setPreference(preferenceId, value) {
    return actualApi.setPreference(preferenceId, value);
  }

  async function getIDByName(type, name) {
    return actualApi.getIDByName(type, name);
  }

  async function getTags() {
    return actualApi.getTags();
  }

  async function createTag(tag) {
    return actualApi.createTag(tag);
  }

  async function updateTag(tagId, tag) {
    return actualApi.updateTag(tagId, tag);
  }

  async function deleteTag(tagId) {
    return actualApi.deleteTag(tagId);
  }

  async function getCategoryNotes(categoryId) {
    const result = await actualApi.getNote(categoryId);
    return result?.note ?? null;
  }

  async function setCategoryNotes(categoryId, note) {
    return actualApi.updateNote(categoryId, note);
  }

  async function getAccountNotes(accountId) {
    const result = await actualApi.getNote(`account-${accountId}`);
    return result?.note ?? null;
  }

  async function setAccountNotes(accountId, note) {
    return actualApi.updateNote(`account-${accountId}`, note);
  }

  async function getBudgetMonthNotes(month) {
    const result = await actualApi.getNote(`budget-${month}`);
    return result?.note ?? null;
  }

  async function setBudgetMonthNotes(month, note) {
    return actualApi.updateNote(`budget-${month}`, note);
  }

  async function getScheduleNotes(scheduleId) {
    const result = await actualApi.getNote(`schedule-${scheduleId}`);
    return result?.note ?? null;
  }

  async function setScheduleNotes(scheduleId, note) {
    return actualApi.updateNote(`schedule-${scheduleId}`, note);
  }

  // Errors raised here carry the HTTP status the route should answer with
  function httpError(status, message) {
    return Object.assign(new Error(message), { status });
  }

  // Automations are only available in newer @actual-app/api releases than some installs have
  function requireApiMethod(name) {
    if (typeof actualApi[name] !== 'function') {
      throw httpError(501, `${name} is not supported by the installed version of @actual-app/api`);
    }
    return actualApi[name];
  }

  async function getCategoryAutomations(categoryId) {
    return requireApiMethod('getCategoryAutomations')(categoryId);
  }

  async function setCategoryAutomations(categoryId, automations) {
    return requireApiMethod('setCategoryAutomations')(categoryId, automations);
  }

  async function getCategoryAutomationCleanup(categoryId) {
    return requireApiMethod('getCategoryAutomationCleanup')(categoryId);
  }

  async function setCategoryAutomationCleanup(categoryId, cleanup) {
    return requireApiMethod('setCategoryAutomationCleanup')(categoryId, cleanup);
  }

  async function getAutomationCleanupGroups() {
    return requireApiMethod('getAutomationCleanupGroups')();
  }

  async function createAutomationCleanupGroup(name) {
    return requireApiMethod('createAutomationCleanupGroup')(name);
  }

  async function getScheduleDates(date, options) {
    return actualApi.getScheduleDates(date, options);
  }

  async function getDashboardPages() {
    return actualApi.getDashboardPages();
  }

  async function getDashboardWidgets(pageId) {
    return actualApi.getDashboardWidgets(pageId);
  }

  // The library accepts writes for ids that don't exist, so they are checked here
  async function requireDashboardPage(pageId) {
    const pages = await getDashboardPages();
    if (!pages.some((page) => page.id === pageId)) {
      throw httpError(404, `Dashboard page with id '${pageId}' not found`);
    }
    return pages;
  }

  async function requireDashboardWidgets(widgetIds) {
    const existingIds = new Set((await getDashboardWidgets()).map((widget) => widget.id));
    const missingId = widgetIds.find((widgetId) => !existingIds.has(widgetId));
    if (missingId !== undefined) {
      throw httpError(404, `Dashboard widget with id '${missingId}' not found`);
    }
  }

  async function createDashboardPage(name) {
    return actualApi.createDashboardPage(name);
  }

  async function renameDashboardPage(pageId, name) {
    await requireDashboardPage(pageId);
    return actualApi.renameDashboardPage(pageId, name);
  }

  async function deleteDashboardPage(pageId) {
    const pages = await requireDashboardPage(pageId);
    if (pages.length <= 1) {
      throw httpError(400, 'Cannot delete the last dashboard page');
    }
    return actualApi.deleteDashboardPage(pageId);
  }

  async function resetDashboard(pageId) {
    await requireDashboardPage(pageId);
    return actualApi.resetDashboard(pageId);
  }

  async function addDashboardWidget(widget) {
    await requireDashboardPage(widget.dashboard_page_id);
    return actualApi.addDashboardWidget(widget);
  }

  async function updateDashboardWidget(widget) {
    await requireDashboardWidgets([widget.id]);
    if (widget.dashboard_page_id !== undefined) {
      await requireDashboardPage(widget.dashboard_page_id);
    }
    return actualApi.updateDashboardWidget(widget);
  }

  async function updateDashboard(widgets) {
    await requireDashboardWidgets(widgets.map((widget) => widget.id));
    for (const widget of widgets) {
      if (widget.dashboard_page_id !== undefined) {
        await requireDashboardPage(widget.dashboard_page_id);
      }
    }
    return actualApi.updateDashboard(widgets);
  }

  async function removeDashboardWidget(widgetId) {
    await requireDashboardWidgets([widgetId]);
    return actualApi.removeDashboardWidget(widgetId);
  }

  async function copyDashboardWidget(widgetId, targetDashboardPageId) {
    await requireDashboardWidgets([widgetId]);
    await requireDashboardPage(targetDashboardPageId);
    return actualApi.copyDashboardWidget(widgetId, targetDashboardPageId);
  }

  async function sync() {
    return actualApi.sync();
  }

  // A batch is not a transaction: whatever was written before a failure stays written.
  // Everything that can be checked is therefore checked before the first write.
  async function batchUpdateMonthCategories(updates) {
    const months = new Set(await getMonths());
    const categories = new Map((await getCategories()).map((category) => [category.id, category]));
    updates.forEach(({ month, categoryId, carryover }, index) => {
      if (!months.has(month)) {
        throw httpError(404, `updates[${index}]: budget month '${month}' not found`);
      }
      const category = categories.get(categoryId);
      if (!category) {
        throw httpError(404, `updates[${index}]: category with id '${categoryId}' not found`);
      }
      if (carryover !== undefined && category.is_income) {
        throw httpError(400, `updates[${index}]: carryover cannot be set on an income category`);
      }
    });
    return actualApi.batchBudgetUpdates(async () => {
      for (const { month, categoryId, budgeted, carryover } of updates) {
        await updateMonthCategory(month, categoryId, { budgeted, carryover });
      }
    });
  }

  async function shutdown() {
    actualApi.shutdown();
  }

  function refreshSincIdToBudgetIdMap() {
    // Unfortunately Actual Node.js api doesn't provide functionality to get the
    // budget id associated to the sync id, this is a hack to do that
    const actualDataDir = getActualDataDir();
    try {
      const directories = listSubDirectories(actualDataDir);
      directories.forEach(subDir => {
        if (fs.existsSync(path.join(actualDataDir, subDir, 'metadata.json'))) {
          const metadataRawContent = getFileContent(path.join(actualDataDir, subDir, 'metadata.json'));
          if (!!metadataRawContent) {
            const metadata = JSON.parse(metadataRawContent);
            syncIdToBudgetId[metadata.groupId] = metadata.id;
          }
        }
      });
    } catch(err) {
      // The system will continue working normally,the only thing is that the budget will be downloaded
      // everytime the api is called
      console.error('Error creating map from sync id to budget id', err);
    }
  }

  async function exportData(budgetSyncId) {
    // The official API exports the budget that is currently loaded; the sync id
    // is only used here to resolve a human readable file name.
    const budget = (await getBudgets() || [])
      .find(b => b.groupId === budgetSyncId && !!b.id);
    if (!budget) {
      throw new Error(`Budget not found for budget sync id ${budgetSyncId}`);
    }
    return {
      fileName: `${new Date().toISOString().split('T')[0]}-${budget.name}.zip`,
      fileBuffer: Buffer.from(await actualApi.exportBudget())
    };
  }

  async function runQuery(query) {
    return actualApi.aqlQuery(query);
  }

  return {
    q: actualApi.q,
    getMonths: getMonths,
    getMonth: getMonth,
    getMonthCategories: getMonthCategories,
    getMonthCategory: getMonthCategory,
    updateMonthCategory: updateMonthCategory,
    applyMonthCategoryTemplate: applyMonthCategoryTemplate,
    getMonthCategoryTemplateAmount: getMonthCategoryTemplateAmount,
    getMonthCategoryGroups: getMonthCategoryGroups,
    getMonthCategoryGroup: getMonthCategoryGroup,
    getAccounts: getAccounts,
    getAccount: getAccount,
    getAccountBalance: getAccountBalance,
    createAccount: createAccount,
    updateAccount: updateAccount,
    deleteAccount: deleteAccount,
    closeAccount: closeAccount,
    reopenAccount: reopenAccount,
    getAccountGroups: getAccountGroups,
    getAccountGroup: getAccountGroup,
    createAccountGroup: createAccountGroup,
    updateAccountGroup: updateAccountGroup,
    deleteAccountGroup: deleteAccountGroup,
    getTransactions: getTransactions,
    addTransaction: addTransaction,
    addTransactions: addTransactions,
    updateTransaction: updateTransaction,
    mergeTransactions: mergeTransactions,
    deleteTransaction: deleteTransaction,
    deleteTransactions: deleteTransactions,
    importTransactions: importTransactions,
    getCategories: getCategories,
    getCategory: getCategory,
    createCategory: createCategory,
    updateCategory: updateCategory,
    deleteCategory: deleteCategory,
    getCategoryGroups: getCategoryGroups,
    createCategoryGroup: createCategoryGroup,
    updateCategoryGroup: updateCategoryGroup,
    deleteCategoryGroup: deleteCategoryGroup,
    getPayees: getPayees,
    getCommonPayees: getCommonPayees,
    createPayee: createPayee,
    updatePayee: updatePayee,
    deletePayee: deletePayee,
    mergePayees: mergePayees,
    addCategoryTransfer: addCategoryTransfer,
    holdBudgetForNextMonth: holdBudgetForNextMonth,
    resetBudgetHold: resetBudgetHold,
    runBankSync: runBankSync,
    getRules: getRules,
    getPayeeRules: getPayeeRules,
    createRule: createRule,
    updateRule: updateRule,
    deleteRule: deleteRule,
    getSchedules: getSchedules,
    getSchedule: getSchedule,
    createSchedule: createSchedule,
    updateSchedule: updateSchedule,
    deleteSchedule: deleteSchedule,
    getBudgets: getBudgets,
    getServerVersion: getServerVersion,
    getPreferences: getPreferences,
    setPreference: setPreference,
    getIDByName: getIDByName,
    getTags: getTags,
    createTag: createTag,
    updateTag: updateTag,
    deleteTag: deleteTag,
    getCategoryNotes: getCategoryNotes,
    setCategoryNotes: setCategoryNotes,
    getAccountNotes: getAccountNotes,
    setAccountNotes: setAccountNotes,
    getBudgetMonthNotes: getBudgetMonthNotes,
    setBudgetMonthNotes: setBudgetMonthNotes,
    getScheduleNotes: getScheduleNotes,
    setScheduleNotes: setScheduleNotes,
    exportData: exportData,
    runQuery: runQuery,
    getCategoryAutomations: getCategoryAutomations,
    setCategoryAutomations: setCategoryAutomations,
    getCategoryAutomationCleanup: getCategoryAutomationCleanup,
    setCategoryAutomationCleanup: setCategoryAutomationCleanup,
    getAutomationCleanupGroups: getAutomationCleanupGroups,
    createAutomationCleanupGroup: createAutomationCleanupGroup,
    getScheduleDates: getScheduleDates,
    getDashboardPages: getDashboardPages,
    createDashboardPage: createDashboardPage,
    renameDashboardPage: renameDashboardPage,
    deleteDashboardPage: deleteDashboardPage,
    resetDashboard: resetDashboard,
    getDashboardWidgets: getDashboardWidgets,
    addDashboardWidget: addDashboardWidget,
    updateDashboardWidget: updateDashboardWidget,
    updateDashboard: updateDashboard,
    removeDashboardWidget: removeDashboardWidget,
    copyDashboardWidget: copyDashboardWidget,
    sync: sync,
    batchUpdateMonthCategories: batchUpdateMonthCategories,
    shutdown: shutdown,
  };
}

exports.Budget = Budget;
exports.importBudgetData = importBudgetData;
exports.clearSyncIdToBudgetIdCache = clearSyncIdToBudgetIdCache;
