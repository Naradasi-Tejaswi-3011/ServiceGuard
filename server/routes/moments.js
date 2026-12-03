const express = require('express');
const momentController = require('../controllers/momentController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(protect);

router.get(
  '/',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ADVISOR),
  momentController.getMomentsOverview
);

router.post(
  '/simulate',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ADVISOR),
  momentController.simulateEvent
);

router.post(
  '/sweep',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  momentController.runPlaybookSweep
);

module.exports = router;
