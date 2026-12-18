const asyncHandler = require('../utils/asyncHandler');
const monitorService = require('../services/monitorService');

const listMonitors = asyncHandler(async (req, res) => {
  const data = await monitorService.listMonitors(req.user._id, req.query);
  return res.status(200).json({
    success: true,
    data,
    message: 'Monitors retrieved successfully',
  });
});

const createMonitor = asyncHandler(async (req, res) => {
  const monitor = await monitorService.createMonitor(req.user._id, req.body);
  return res.status(201).json({
    success: true,
    data: { monitor },
    message: 'Monitor created successfully',
  });
});

const getMonitorById = asyncHandler(async (req, res) => {
  const data = await monitorService.getMonitorDetail(req.user._id, req.params.id);
  return res.status(200).json({
    success: true,
    data,
    message: 'Monitor details retrieved successfully',
  });
});

const updateMonitor = asyncHandler(async (req, res) => {
  const monitor = await monitorService.updateMonitor(req.user._id, req.params.id, req.body);
  return res.status(200).json({
    success: true,
    data: { monitor },
    message: 'Monitor updated successfully',
  });
});

const deleteMonitor = asyncHandler(async (req, res) => {
  const result = await monitorService.deleteMonitor(req.user._id, req.params.id);
  return res.status(200).json({
    success: true,
    data: { deletedId: result?.deletedId || req.params.id },
    message: 'Monitor deleted successfully',
  });
});

const pingMonitor = asyncHandler(async (req, res) => {
  const data = await monitorService.pingMonitor(req.user._id, req.params.id);
  return res.status(200).json({
    success: true,
    data,
    message: 'Monitor probe completed',
  });
});

module.exports = {
  listMonitors,
  createMonitor,
  getMonitorById,
  updateMonitor,
  deleteMonitor,
  pingMonitor,
};
