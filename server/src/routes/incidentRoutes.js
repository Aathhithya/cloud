const express = require('express');
const incidentController = require('../controllers/incidentController');
const authMiddleware = require('../middlewares/authMiddleware');
const validateRequest = require('../middlewares/validateRequest');
const {
  updateIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
} = require('../validators/incidentValidator');

const router = express.Router();

router.use(authMiddleware);

router.get(
  '/',
  validateRequest({ query: listIncidentsQuerySchema }),
  incidentController.listIncidents
);

router.get(
  '/:id',
  validateRequest({ params: incidentIdParamSchema }),
  incidentController.getIncidentById
);

router.patch(
  '/:id',
  validateRequest({ params: incidentIdParamSchema, body: updateIncidentSchema }),
  incidentController.updateIncident
);

module.exports = router;
