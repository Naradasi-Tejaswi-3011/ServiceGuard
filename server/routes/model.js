const express = require('express');
const modelController = require('../controllers/modelController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ANALYST)
);

router.post(
  '/run',
  modelController.runModel
);
router.get('/latest', modelController.getLatest);
router.get('/history', modelController.getHistory);
router.get('/feature-importance', modelController.getFeatureImportance);
router.get('/performance', modelController.getPerformance);

module.exports = router;
