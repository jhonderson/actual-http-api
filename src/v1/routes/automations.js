const { handleRouteError, badRequest } = require('./route-errors');

/**
 * @swagger
 * tags:
 *   - name: Automations
 *     description: Endpoints for budget automations and end of month cleanup. See [Automations official documentation](https://actualbudget.org/docs/api/reference#automations)
 * components:
 *   schemas:
 *     Automation:
 *       type: object
 *       required:
 *         - type
 *       properties:
 *         type:
 *           type: string
 *           enum: ['periodic', 'by', 'spend', 'schedule', 'average', 'weeklyAverage', 'copy', 'percentage', 'refill', 'remainder', 'limit', 'goal']
 *         description:
 *           type: string
 *       additionalProperties: true
 *       description: The remaining fields depend on the type, see the official documentation
 *     CleanupRole:
 *       type: object
 *       required:
 *         - role
 *       properties:
 *         role:
 *           type: string
 *           enum: ['source', 'sink', 'overspend']
 *         groupId:
 *           type: string
 *           nullable: true
 *           description: Cleanup group id, required for overspend
 *         weight:
 *           type: number
 *           description: Only for sink (default 1)
 *     CleanupGroup:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         name:
 *           type: string
 */

module.exports = (router) => {
  /**
   * @swagger
   * /budgets/{budgetSyncId}/categories/{categoryId}/automations:
   *   get:
   *     summary: Returns the automations of a category
   *     description: "Requires an @actual-app/api release with automation support, otherwise responds 501. Expense categories only."
   *     tags: [Automations]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/categoryId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Automations
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required:
   *                 - data
   *               properties:
   *                 data:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/Automation'
   *       '400':
   *         $ref: '#/components/responses/400'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   *       '501':
   *         $ref: '#/components/responses/501'
   *   put:
   *     summary: Replaces the automations of a category
   *     description: "Replaces the whole list, an empty list removes them all. Removes the template and cleanup lines from the category note. Requires an @actual-app/api release with automation support, otherwise responds 501. Expense categories only."
   *     tags: [Automations]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/categoryId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - automations
   *             properties:
   *               automations:
   *                 type: array
   *                 items:
   *                   $ref: '#/components/schemas/Automation'
   *     responses:
   *       '200':
   *         description: Automations updated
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
   *       '501':
   *         $ref: '#/components/responses/501'
   */
  router.get('/budgets/:budgetSyncId/categories/:categoryId/automations', async (req, res, next) => {
    try {
      res.json({ 'data': await res.locals.budget.getCategoryAutomations(req.params.categoryId) });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.put('/budgets/:budgetSyncId/categories/:categoryId/automations', async (req, res, next) => {
    try {
      const { automations } = req.body || {};
      if (!Array.isArray(automations)) {
        throw badRequest('automations is required and must be an array');
      }
      await res.locals.budget.setCategoryAutomations(req.params.categoryId, automations);
      res.json({ 'message': 'Automations updated' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/categories/{categoryId}/automation-cleanup:
   *   get:
   *     summary: Returns the cleanup roles of a category
   *     description: "Requires an @actual-app/api release with automation support, otherwise responds 501. Expense categories only."
   *     tags: [Automations]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/categoryId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Cleanup roles
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required:
   *                 - data
   *               properties:
   *                 data:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/CleanupRole'
   *       '400':
   *         $ref: '#/components/responses/400'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   *       '501':
   *         $ref: '#/components/responses/501'
   *   put:
   *     summary: Replaces the cleanup roles of a category
   *     description: "Replaces the whole list, an empty list removes them all. The category must already use automations. Requires an @actual-app/api release with automation support, otherwise responds 501. Expense categories only."
   *     tags: [Automations]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/categoryId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - cleanup
   *             properties:
   *               cleanup:
   *                 type: array
   *                 items:
   *                   $ref: '#/components/schemas/CleanupRole'
   *     responses:
   *       '200':
   *         description: Cleanup roles updated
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
   *       '501':
   *         $ref: '#/components/responses/501'
   */
  router.get('/budgets/:budgetSyncId/categories/:categoryId/automation-cleanup', async (req, res, next) => {
    try {
      res.json({ 'data': await res.locals.budget.getCategoryAutomationCleanup(req.params.categoryId) });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.put('/budgets/:budgetSyncId/categories/:categoryId/automation-cleanup', async (req, res, next) => {
    try {
      const { cleanup } = req.body || {};
      if (!Array.isArray(cleanup)) {
        throw badRequest('cleanup is required and must be an array');
      }
      await res.locals.budget.setCategoryAutomationCleanup(req.params.categoryId, cleanup);
      res.json({ 'message': 'Cleanup roles updated' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/automation-cleanup-groups:
   *   get:
   *     summary: Returns all cleanup groups
   *     description: "Requires an @actual-app/api release with automation support, otherwise responds 501."
   *     tags: [Automations]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Cleanup groups
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required:
   *                 - data
   *               properties:
   *                 data:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/CleanupGroup'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   *       '501':
   *         $ref: '#/components/responses/501'
   *   post:
   *     summary: Creates a cleanup group
   *     description: "Returns the id of the existing group when one has the same name. Requires an @actual-app/api release with automation support, otherwise responds 501."
   *     tags: [Automations]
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
   *               - name
   *             properties:
   *               name:
   *                 type: string
   *     responses:
   *       '200':
   *         description: Cleanup group id
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required:
   *                 - data
   *               properties:
   *                 data:
   *                   type: string
   *       '400':
   *         $ref: '#/components/responses/400'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   *       '501':
   *         $ref: '#/components/responses/501'
   */
  router.get('/budgets/:budgetSyncId/automation-cleanup-groups', async (req, res, next) => {
    try {
      res.json({ 'data': await res.locals.budget.getAutomationCleanupGroups() });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.post('/budgets/:budgetSyncId/automation-cleanup-groups', async (req, res, next) => {
    try {
      const { name } = req.body || {};
      if (typeof name !== 'string' || !name.trim()) {
        throw badRequest('name is required');
      }
      res.json({ 'data': await res.locals.budget.createAutomationCleanupGroup(name) });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });
};
