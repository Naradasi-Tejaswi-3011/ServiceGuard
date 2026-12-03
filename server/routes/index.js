const express = require('express');
const authRoutes = require('./auth');
const customerRoutes = require('./customers');
const campaignRoutes = require('./campaigns');
const interventionRoutes = require('./interventions');
const analyticsRoutes = require('./analytics');
const modelRoutes = require('./model');
const recoveryRoutes = require('./recovery');
const dataRoutes = require('./data');
const dealershipRoutes = require('./dealerships');
const momentRoutes = require('./moments');
const settingsController = require('../controllers/settingsController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/customers', customerRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/interventions', interventionRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/model', modelRoutes);
router.use('/recovery', recoveryRoutes);
router.use('/data', dataRoutes);
router.use('/dealerships', dealershipRoutes);
router.use('/moments', momentRoutes);

router.get(
  '/settings',
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ANALYST),
  settingsController.getSettings
);
router.get(
  '/settings/audit-logs',
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ANALYST),
  settingsController.getAuditLogs
);
router.put(
  '/settings',
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  settingsController.updateSettings
);
router.patch(
  '/settings',
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  settingsController.updateSettings
);

module.exports = router;
