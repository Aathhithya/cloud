const express = require('express');
const monitorController = require('../controllers/monitorController');
const authMiddleware = require('../middlewares/authMiddleware');
const validateRequest = require('../middlewares/validateRequest');
const {
  createMonitorSchema,
  updateMonitorSchema,
  monitorIdParamSchema,
  listMonitorsQuerySchema,
} = require('../validators/monitorValidator');

const router = express.Router();

router.use(authMiddleware);

router.get(
  '/',
  validateRequest({ query: listMonitorsQuerySchema }),
  monitorController.listMonitors
);

router.post(
  '/',
  validateRequest({ body: createMonitorSchema }),
  monitorController.createMonitor
);

router.get(
  '/:id',
  validateRequest({ params: monitorIdParamSchema }),
  monitorController.getMonitorById
);

router.patch(
  '/:id',
  validateRequest({ params: monitorIdParamSchema, body: updateMonitorSchema }),
  monitorController.updateMonitor
);

router.delete(
  '/:id',
  validateRequest({ params: monitorIdParamSchema }),
  monitorController.deleteMonitor
);

router.post(
  '/:id/ping',
  validateRequest({ params: monitorIdParamSchema }),
  monitorController.pingMonitor
);

module.exports = router;
