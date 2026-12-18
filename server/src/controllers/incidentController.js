const asyncHandler = require('../utils/asyncHandler');
const incidentService = require('../services/incidentService');

const listIncidents = asyncHandler(async (req, res) => {
  const incidents = await incidentService.listIncidents(req.user._id, req.query);
  return res.status(200).json({
    success: true,
    data: { incidents },
    message: 'Incidents retrieved successfully',
  });
});

const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncidentById(req.user._id, req.params.id);
  return res.status(200).json({
    success: true,
    data: { incident },
    message: 'Incident retrieved successfully',
  });
});

const updateIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncident(req.user._id, req.params.id, req.body);
  return res.status(200).json({
    success: true,
    data: { incident },
    message: 'Incident updated successfully',
  });
});

module.exports = {
  listIncidents,
  getIncidentById,
  updateIncident,
};
