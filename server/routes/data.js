const express = require('express');
const dataController = require('../controllers/dataController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();
const canReadDataGovernance = requireRole(
  ROLES.ADMIN,
  ROLES.SERVICE_MANAGER,
  ROLES.ANALYST
);

router.post('/seed', protect, requireRole(ROLES.ADMIN), dataController.seed);
router.post(
  '/reset',
  protect,
  requireRole(ROLES.ADMIN),
  dataController.reset
);
router.get('/status', protect, canReadDataGovernance, dataController.status);
router.get('/dictionary', protect, canReadDataGovernance, dataController.dictionary);

module.exports = router;
