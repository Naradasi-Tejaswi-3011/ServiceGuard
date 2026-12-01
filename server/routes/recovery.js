const express = require('express');
const recoveryController = require('../controllers/recoveryController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ANALYST)
);

router.get('/summary', recoveryController.getSummary);
router.get('/campaigns', recoveryController.getCampaigns);
router.get('/interventions', recoveryController.getInterventions);
router.get('/store-performance', recoveryController.getStorePerformance);
router.get('/control-vs-treatment', recoveryController.getControlVsTreatment);

module.exports = router;
