const { handleRouteError, badRequest } = require('./route-errors');

/**
 * @swagger
 * tags:
 *   - name: Sync and batch
 *     description: Endpoints for syncing and batching budget changes
 * components:
 *   schemas:
 *     BudgetUpdate:
 *       type: object
 *       required:
 *         - month
 *         - categoryId
 *       properties:
 *         month:
 *           type: string
 *           description: YYYY-MM
 *         categoryId:
 *           type: string
 *         budgeted:
 *           type: integer
 *         carryover:
 *           type: boolean
 */

module.exports = (router) => {
  /**
   * @swagger
   * /budgets/{budgetSyncId}/sync:
   *   post:
   *     summary: Syncs the budget with the Actual server
   *     tags: [Sync and batch]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Budget synced
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/GeneralResponseMessage'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   */
  router.post('/budgets/:budgetSyncId/sync', async (req, res, next) => {
    try {
      await res.locals.budget.sync();
      res.json({ 'message': 'Budget synced' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/budget-updates:
   *   post:
   *     summary: Applies several budget changes in one batch
   *     description: "Each update needs budgeted, carryover or both. All updates are validated before any is applied, but the batch is not a transaction."
   *     tags: [Sync and batch]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - updates
   *             properties:
   *               updates:
   *                 type: array
   *                 items:
   *                   $ref: '#/components/schemas/BudgetUpdate'
   *     responses:
   *       '200':
   *         description: Budget updated
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/GeneralResponseMessage'
   *       '400':
   *         $ref: '#/components/responses/400'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   */
  router.post('/budgets/:budgetSyncId/budget-updates', async (req, res, next) => {
    try {
      const { updates } = req.body || {};
      validateUpdates(updates);
      await res.locals.budget.batchUpdateMonthCategories(updates);
      res.json({ 'message': 'Budget updated' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });
};

function validateUpdates(updates) {
  if (!Array.isArray(updates) || !updates.length) {
    throw badRequest('updates is required and must be a non-empty array');
  }
  updates.forEach((update, index) => {
    const { month, categoryId, budgeted, carryover } = update || {};
    if (!month || !categoryId) {
      throw badRequest(`updates[${index}]: month and categoryId are required`);
    }
    if (budgeted === undefined && carryover === undefined) {
      throw badRequest(`updates[${index}]: budgeted or carryover is required`);
    }
    if (budgeted !== undefined && !Number.isInteger(budgeted)) {
      throw badRequest(`updates[${index}]: budgeted must be an integer`);
    }
    if (carryover !== undefined && typeof carryover !== 'boolean') {
      throw badRequest(`updates[${index}]: carryover must be a boolean`);
    }
  });
}
