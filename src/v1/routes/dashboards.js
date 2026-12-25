const { handleRouteError, badRequest } = require('./route-errors');

// The library stores any type it is given, so unknown ones are rejected here
const WIDGET_TYPES = [
  'net-worth-card', 'cash-flow-card', 'spending-card', 'crossover-card', 'budget-analysis-card',
  'markdown-card', 'summary-card', 'calendar-card', 'formula-card', 'custom-report', 'sankey-card',
  'balance-forecast-card', 'age-of-money-card', 'monte-carlo-card',
];

/**
 * @swagger
 * tags:
 *   - name: Dashboards
 *     description: Endpoints for dashboard pages and widgets. See [Dashboards official documentation](https://actualbudget.org/docs/api/reference#dashboards)
 * components:
 *   parameters:
 *     dashboardPageId:
 *       name: pageId
 *       in: path
 *       schema:
 *         type: string
 *       required: true
 *       description: Dashboard page id
 *     dashboardWidgetId:
 *       name: widgetId
 *       in: path
 *       schema:
 *         type: string
 *       required: true
 *       description: Dashboard widget id
 *   schemas:
 *     DashboardPage:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         name:
 *           type: string
 *     DashboardWidget:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         dashboard_page_id:
 *           type: string
 *         type:
 *           type: string
 *           enum: ['net-worth-card', 'cash-flow-card', 'spending-card', 'crossover-card', 'budget-analysis-card', 'markdown-card', 'summary-card', 'calendar-card', 'formula-card', 'custom-report', 'sankey-card', 'balance-forecast-card', 'age-of-money-card', 'monte-carlo-card']
 *         x:
 *           type: integer
 *         y:
 *           type: integer
 *         width:
 *           type: integer
 *         height:
 *           type: integer
 *         meta:
 *           type: object
 *           nullable: true
 *           description: Settings specific to the widget type
 */

module.exports = (router) => {
  /**
   * @swagger
   * /budgets/{budgetSyncId}/dashboard-pages:
   *   get:
   *     summary: Returns all dashboard pages
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Dashboard pages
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
   *                     $ref: '#/components/schemas/DashboardPage'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   *   post:
   *     summary: Creates a dashboard page
   *     tags: [Dashboards]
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
   *         description: Dashboard page id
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
   */
  router.get('/budgets/:budgetSyncId/dashboard-pages', async (req, res, next) => {
    try {
      res.json({ 'data': await res.locals.budget.getDashboardPages() });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.post('/budgets/:budgetSyncId/dashboard-pages', async (req, res, next) => {
    try {
      const { name } = req.body || {};
      if (typeof name !== 'string' || !name.trim()) {
        throw badRequest('name is required');
      }
      res.json({ 'data': await res.locals.budget.createDashboardPage(name) });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/dashboard-pages/{pageId}:
   *   patch:
   *     summary: Renames a dashboard page
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/dashboardPageId'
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
   *         description: Dashboard page renamed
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
   *   delete:
   *     summary: Deletes a dashboard page and its widgets
   *     description: "The last remaining page cannot be deleted."
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/dashboardPageId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Dashboard page deleted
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
  router.patch('/budgets/:budgetSyncId/dashboard-pages/:pageId', async (req, res, next) => {
    try {
      const { name } = req.body || {};
      if (typeof name !== 'string' || !name.trim()) {
        throw badRequest('name is required');
      }
      await res.locals.budget.renameDashboardPage(req.params.pageId, name);
      res.json({ 'message': 'Dashboard page renamed' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.delete('/budgets/:budgetSyncId/dashboard-pages/:pageId', async (req, res, next) => {
    try {
      await res.locals.budget.deleteDashboardPage(req.params.pageId);
      res.json({ 'message': 'Dashboard page deleted' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/dashboard-pages/{pageId}/reset:
   *   post:
   *     summary: Resets a dashboard page to its default widgets
   *     description: "Removes every widget on the page."
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/dashboardPageId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Dashboard page reset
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
  router.post('/budgets/:budgetSyncId/dashboard-pages/:pageId/reset', async (req, res, next) => {
    try {
      await res.locals.budget.resetDashboard(req.params.pageId);
      res.json({ 'message': 'Dashboard page reset' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/dashboard-widgets:
   *   get:
   *     summary: Returns dashboard widgets
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *       - in: query
   *         name: pageId
   *         required: false
   *         schema:
   *           type: string
   *         description: Only return the widgets of this dashboard page
   *     responses:
   *       '200':
   *         description: Dashboard widgets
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
   *                     $ref: '#/components/schemas/DashboardWidget'
   *       '404':
   *         $ref: '#/components/responses/404'
   *       '500':
   *         $ref: '#/components/responses/500'
   *   post:
   *     summary: Adds a widget to a dashboard page
   *     description: "Requires dashboard_page_id, type, width and height. Send both x and y, or neither to place the widget automatically. No id is returned, list the widgets to find it."
   *     tags: [Dashboards]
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
   *               - widget
   *             properties:
   *               widget:
   *                 $ref: '#/components/schemas/DashboardWidget'
   *     responses:
   *       '200':
   *         description: Dashboard widget added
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
   *   patch:
   *     summary: Updates several dashboard widgets at once
   *     description: "Each widget must include its id. Useful for changing the grid layout."
   *     tags: [Dashboards]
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
   *               - widgets
   *             properties:
   *               widgets:
   *                 type: array
   *                 items:
   *                   $ref: '#/components/schemas/DashboardWidget'
   *     responses:
   *       '200':
   *         description: Dashboard widgets updated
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
  router.get('/budgets/:budgetSyncId/dashboard-widgets', async (req, res, next) => {
    try {
      res.json({ 'data': await res.locals.budget.getDashboardWidgets(req.query.pageId) });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.post('/budgets/:budgetSyncId/dashboard-widgets', async (req, res, next) => {
    try {
      const { widget } = req.body || {};
      validateNewWidget(widget);
      await res.locals.budget.addDashboardWidget(widget);
      res.json({ 'message': 'Dashboard widget added' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.patch('/budgets/:budgetSyncId/dashboard-widgets', async (req, res, next) => {
    try {
      const { widgets } = req.body || {};
      if (!Array.isArray(widgets) || !widgets.length || !widgets.every((widget) => widget?.id)) {
        throw badRequest('widgets is required and every widget must have an id');
      }
      widgets.forEach(validateWidgetType);
      await res.locals.budget.updateDashboard(widgets);
      res.json({ 'message': 'Dashboard widgets updated' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/dashboard-widgets/{widgetId}:
   *   patch:
   *     summary: Updates a dashboard widget
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/dashboardWidgetId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - widget
   *             properties:
   *               widget:
   *                 $ref: '#/components/schemas/DashboardWidget'
   *     responses:
   *       '200':
   *         description: Dashboard widget updated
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
   *   delete:
   *     summary: Removes a dashboard widget
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/dashboardWidgetId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     responses:
   *       '200':
   *         description: Dashboard widget removed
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
  router.patch('/budgets/:budgetSyncId/dashboard-widgets/:widgetId', async (req, res, next) => {
    try {
      const { widget } = req.body || {};
      if (!widget || typeof widget !== 'object' || Array.isArray(widget)) {
        throw badRequest('widget is required');
      }
      validateWidgetType(widget);
      await res.locals.budget.updateDashboardWidget({ ...widget, id: req.params.widgetId });
      res.json({ 'message': 'Dashboard widget updated' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  router.delete('/budgets/:budgetSyncId/dashboard-widgets/:widgetId', async (req, res, next) => {
    try {
      await res.locals.budget.removeDashboardWidget(req.params.widgetId);
      res.json({ 'message': 'Dashboard widget removed' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });

  /**
   * @swagger
   * /budgets/{budgetSyncId}/dashboard-widgets/{widgetId}/copy:
   *   post:
   *     summary: Copies a widget to a dashboard page
   *     tags: [Dashboards]
   *     security:
   *       - apiKey: []
   *     parameters:
   *       - $ref: '#/components/parameters/budgetSyncId'
   *       - $ref: '#/components/parameters/dashboardWidgetId'
   *       - $ref: '#/components/parameters/budgetEncryptionPassword'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - targetDashboardPageId
   *             properties:
   *               targetDashboardPageId:
   *                 type: string
   *     responses:
   *       '200':
   *         description: Dashboard widget copied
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
  router.post('/budgets/:budgetSyncId/dashboard-widgets/:widgetId/copy', async (req, res, next) => {
    try {
      const { targetDashboardPageId } = req.body || {};
      if (!targetDashboardPageId) {
        throw badRequest('targetDashboardPageId is required');
      }
      await res.locals.budget.copyDashboardWidget(req.params.widgetId, targetDashboardPageId);
      res.json({ 'message': 'Dashboard widget copied' });
    } catch (err) {
      handleRouteError(err, res, next);
    }
  });
};

function validateWidgetType({ type }) {
  if (type !== undefined && !WIDGET_TYPES.includes(type)) {
    throw badRequest(`widget type must be one of: ${WIDGET_TYPES.join(', ')}`);
  }
}

function validateNewWidget(widget) {
  if (!widget || !widget.dashboard_page_id || !widget.type) {
    throw badRequest('widget with dashboard_page_id and type is required');
  }
  validateWidgetType(widget);
  if (!Number.isInteger(widget.width) || !Number.isInteger(widget.height)) {
    throw badRequest('widget width and height are required and must be integers');
  }
  if ((widget.x === undefined) !== (widget.y === undefined)) {
    throw badRequest('widget x and y must be sent together or not at all');
  }
}
