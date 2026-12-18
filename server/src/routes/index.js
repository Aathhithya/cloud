const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./authRoutes');
const monitorRoutes = require('./monitorRoutes');
const incidentRoutes = require('./incidentRoutes');

const router = express.Router();

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

router.get('/health', (_req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      dbState: DB_STATES[mongoose.connection.readyState] || 'unknown',
    },
    message: 'OpsPulse API is healthy',
  });
});

router.use('/auth', authRoutes);
router.use('/monitors', monitorRoutes);
router.use('/incidents', incidentRoutes);

module.exports = router;
