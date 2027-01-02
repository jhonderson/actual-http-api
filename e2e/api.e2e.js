// Runs the Docker image against a real Actual server. Every write is read back through the API, and at the
// end through the official library, so an error that affects both the writes and the reads of the API is found.
// The tests run in order and share the budget.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  BUDGET_PASSWORD, compose, createBudgets, cleanUp, eventually, request, startActualServer, startApi, withLibrary,
} = require('./helpers');

const MONTH = new Date().toISOString().slice(0, 7);
const DAY = `${MONTH}-01`;

let budgets;
const ids = {};

const call = async (method, path, body, status = 200) => {
  const res = await request(method, `/budgets/${budgets.plain}${path}`, { body });
  assert.equal(res.status, status, `${method} ${path}: ${JSON.stringify(res.body)}`);
  return res.body;
};
const read = async (path) => (await call('GET', path)).data;
const create = async (path, body) => (await call('POST', path, body)).data;
const transactions = (accountId = ids.account) => read(`/accounts/${accountId}/transactions?since_date=${DAY}`);
const findTransaction = async (importedId) => (await transactions()).find((t) => t.imported_id === importedId);

before(() => {
  compose('build', 'api');
});

after(cleanUp);

test('reports that Actual is unreachable, and recovers once it is up', async () => {
  await startApi();
  const down = await request('GET', '/budgets');
  assert.equal(down.status, 500);
  assert.equal(down.body.code, 'network-failure');

  await startActualServer();
  budgets = await createBudgets();

  const up = await request('GET', '/budgets');
  assert.equal(up.status, 200);
  assert.deepEqual(up.body.data.map((budget) => budget.name).sort(), ['Encrypted', 'Plain']);
});

test('rejects requests without a valid API key', async () => {
  for (const apiKey of [null, 'wrong']) {
    assert.equal((await request('GET', '/budgets', { apiKey })).status, 403);
    assert.equal((await request('GET', `/budgets/${budgets.plain}/accounts`, { apiKey })).status, 403);
  }
});

test('accounts', async () => {
  ids.account = await create('/accounts', { account: { name: 'Checking', offbudget: false, initialBalance: 100000 } });
  ids.savings = await create('/accounts', { account: { name: 'Savings', offbudget: true } });
  await call('PATCH', `/accounts/${ids.savings}`, { account: { name: 'Savings renamed' } });

  const accounts = await read('/accounts');
  assert.deepEqual(accounts.map(({ name, offbudget }) => [name, offbudget]).sort(), [['Checking', false], ['Savings renamed', true]]);
  assert.equal(await read(`/accounts/${ids.account}/balance`), 100000);
});

test('categories', async () => {
  ids.group = await create('/categorygroups', { category_group: { name: 'Living' } });
  ids.food = await create('/categories', { category: { name: 'Food', group_id: ids.group } });
  ids.fun = await create('/categories', { category: { name: 'Fun', group_id: ids.group } });
  const removed = await create('/categories', { category: { name: 'Removed', group_id: ids.group } });
  await call('PATCH', `/categories/${ids.fun}`, { category: { name: 'Leisure', group_id: ids.group } });
  await call('DELETE', `/categories/${removed}`);

  const group = (await read('/categorygroups')).find(({ id }) => id === ids.group);
  assert.equal(group.name, 'Living');
  assert.deepEqual(group.categories.map(({ name }) => name).sort(), ['Food', 'Leisure']);
});

test('payees', async () => {
  ids.payee = await create('/payees', { payee: { name: 'Market' } });
  await call('PATCH', `/payees/${ids.payee}`, { payee: { name: 'Supermarket' } });

  assert.equal((await read(`/payees/${ids.payee}`)).name, 'Supermarket');
});

test('transactions change the account balance', async () => {
  await call('POST', `/accounts/${ids.account}/transactions`, {
    transaction: { account: ids.account, date: DAY, amount: -1234, payee: ids.payee, category: ids.food, notes: 'Ñandú 🛒', imported_id: 'one' },
  });
  await call('POST', `/accounts/${ids.account}/transactions/batch`, {
    transactions: [
      { account: ids.account, date: DAY, amount: -500, category: ids.food, imported_id: 'two' },
      { account: ids.account, date: DAY, amount: -900, category: ids.fun, imported_id: 'three' },
    ],
  });

  const { id, account, date, amount, payee, category, notes } = await findTransaction('one');
  assert.deepEqual({ account, date, amount, payee, category, notes }, {
    account: ids.account, date: DAY, amount: -1234, payee: ids.payee, category: ids.food, notes: 'Ñandú 🛒',
  });

  await call('PATCH', `/transactions/${id}`, { transaction: { amount: -2000 } });
  await call('DELETE', `/transactions/${(await findTransaction('three')).id}`);

  assert.equal((await findTransaction('one')).amount, -2000);
  assert.equal(await findTransaction('three'), undefined);
  assert.equal(await read(`/accounts/${ids.account}/balance`), 100000 - 2000 - 500);
});

test('rules run on imported transactions, and importing twice adds nothing', async () => {
  ids.rule = (await create('/rules', {
    rule: {
      stage: 'pre',
      conditionsOp: 'and',
      conditions: [{ field: 'payee', op: 'is', value: ids.payee }],
      actions: [{ op: 'set', field: 'category', value: ids.fun }],
    },
  })).id;
  const body = { transactions: [{ account: ids.account, date: DAY, amount: -300, payee: ids.payee, imported_id: 'imported' }] };

  const first = await create(`/accounts/${ids.account}/transactions/import`, body);
  const second = await create(`/accounts/${ids.account}/transactions/import`, body);

  assert.equal(first.added.length, 1);
  assert.equal(second.added.length, 0);
  assert.equal((await findTransaction('imported')).category, ids.fun);
});

test('budget month amounts', async () => {
  await call('PATCH', `/months/${MONTH}/categories/${ids.food}`, { category: { budgeted: 10000, carryover: true } });
  await call('POST', `/months/${MONTH}/categorytransfers`, {
    categorytransfer: { fromCategoryId: ids.food, toCategoryId: ids.fun, amount: 1000 },
  });

  const { budgeted, spent, balance, carryover } = await read(`/months/${MONTH}/categories/${ids.food}`);
  assert.deepEqual({ budgeted, spent, balance, carryover }, { budgeted: 9000, spent: -2500, balance: 6500, carryover: true });
  const fun = await read(`/months/${MONTH}/categories/${ids.fun}`);
  assert.deepEqual([fun.budgeted, fun.spent, fun.balance], [1000, -300, 700]);
});

test('schedules', async () => {
  ids.schedule = await create('/schedules', {
    schedule: {
      name: 'Rent', account: ids.account, payee: ids.payee, amount: -50000, amountOp: 'is', posts_transaction: false,
      date: { start: '2030-01-31', frequency: 'monthly', interval: 1, patterns: [], skipWeekend: false, weekendSolveMode: 'after', endMode: 'never' },
    },
  });

  const { name, amount, next_date: nextDate } = await read(`/schedules/${ids.schedule}`);
  assert.deepEqual({ name, amount, nextDate }, { name: 'Rent', amount: -50000, nextDate: '2030-01-31' });
});

test('notes and tags', async () => {
  await call('PUT', `/notes/category/${ids.food}`, { data: 'Groceries only' });
  ids.tag = (await create('/tags', { tag: { tag: 'trip', color: '#ff0000' } }));

  assert.equal(await read(`/notes/category/${ids.food}`), 'Groceries only');
  assert.deepEqual((await read('/tags')).map(({ tag, color }) => [tag, color]), [['trip', '#ff0000']]);
});

test('automations set the budgeted amount', async () => {
  const automation = { type: 'periodic', amount: 7500, period: { period: 'month', amount: 1 }, starting: DAY, priority: 0 };
  await call('PUT', `/categories/${ids.fun}/automations`, { automations: [automation] });
  const [saved] = await read(`/categories/${ids.fun}/automations`);
  assert.equal(saved.type, 'periodic');
  assert.equal(saved.amount, 7500);

  await call('POST', `/months/${MONTH}/categories/${ids.fun}/template`);
  assert.equal((await read(`/months/${MONTH}/categories/${ids.fun}`)).budgeted, 7500);

  const groupId = await create('/automation-cleanup-groups', { name: 'Pool' });
  await call('PUT', `/categories/${ids.fun}/automation-cleanup`, { cleanup: [{ role: 'source', groupId }] });
  assert.deepEqual(await read(`/categories/${ids.fun}/automation-cleanup`), [{ role: 'source', groupId }]);
});

test('encrypted budgets need their password', async () => {
  const accounts = (password) => request('GET', `/budgets/${budgets.encrypted}/accounts`, {
    headers: password && { 'budget-encryption-password': password },
  });

  const missing = await accounts();
  assert.deepEqual([missing.status, missing.body.code], [400, 'missing-key']);
  const wrong = await accounts('wrong');
  assert.deepEqual([wrong.status, wrong.body.code], [400, 'decrypt-failure']);
  const right = await accounts(BUDGET_PASSWORD);
  assert.deepEqual([right.status, right.body.data?.[0].name], [200, 'Secret account']);
});

test('errors have the right status', async () => {
  const unknown = await request('GET', '/budgets/unknown/accounts');
  assert.deepEqual([unknown.status, unknown.body.code], [404, 'budget-not-found']);
  await call('GET', '/months/2026-99', undefined, 404);
  await call('POST', '/accounts', {}, 400);
  await call('PUT', `/categories/${ids.fun}/automations`, { automations: [{ type: 'unknown' }] }, 400);
});

test('an exported budget can be imported', async () => {
  const { status, body } = await request('GET', `/budgets/${budgets.plain}/export`);
  assert.equal(status, 200);

  const imported = await request('POST', '/budgets/import', { body });
  assert.equal(imported.status, 201, JSON.stringify(imported.body));
  const copy = await request('GET', `/budgets/${imported.body.data.syncId}/accounts/${ids.account}/balance`);
  assert.equal(copy.body.data, 97200);
});

test('the official library reads the same data from the server', async () => {
  await withLibrary(async (actual) => {
    await actual.downloadBudget(budgets.plain);
    // The API uploads its last changes in the background
    await eventually(async () => {
      await actual.sync();
      assert.equal((await actual.getCategoryAutomationCleanup(ids.fun)).length, 1);
    });

    assert.equal(await actual.getAccountBalance(ids.account), 97200);
    const saved = (await actual.getTransactions(ids.account, DAY, DAY)).filter((t) => t.imported_id);
    assert.deepEqual(saved.map((t) => [t.imported_id, t.amount, t.category]).sort(), [
      ['imported', -300, ids.fun], ['one', -2000, ids.food], ['two', -500, ids.food],
    ]);
    assert.equal(saved.find((t) => t.imported_id === 'one').notes, 'Ñandú 🛒');

    const month = await actual.getBudgetMonth(MONTH);
    const categories = month.categoryGroups.flatMap((group) => group.categories);
    const budgeted = (id) => categories.find((category) => category.id === id).budgeted;
    assert.deepEqual([budgeted(ids.food), budgeted(ids.fun)], [9000, 7500]);

    assert.ok((await actual.getPayees()).some((payee) => payee.name === 'Supermarket'));
    assert.ok((await actual.getRules()).some((rule) => rule.id === ids.rule));
    assert.ok((await actual.getSchedules()).some((schedule) => schedule.name === 'Rent'));
    assert.equal((await actual.getNote(ids.food)).note, 'Groceries only');
  });
});

test('the API reads the changes made by other clients', async () => {
  await withLibrary(async (actual) => {
    await actual.downloadBudget(budgets.plain);
    await actual.addTransactions(ids.account, [{ date: DAY, amount: -200, imported_id: 'library' }]);
    await actual.sync();
  });

  assert.equal((await findTransaction('library')).amount, -200);
  assert.equal(await read(`/accounts/${ids.account}/balance`), 97000);
});

test('a new container without local data reads everything from the server', async () => {
  await startApi('--force-recreate', '--renew-anon-volumes');

  assert.equal(await read(`/accounts/${ids.account}/balance`), 97000);
  assert.equal((await read(`/months/${MONTH}/categories/${ids.fun}`)).budgeted, 7500);
});
