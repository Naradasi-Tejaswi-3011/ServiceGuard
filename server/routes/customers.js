const express = require('express');
const customerController = require('../controllers/customerController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ADVISOR)
);

router.get('/', customerController.getCustomers);
router.get('/export', customerController.exportCSV);
router.get('/:id', customerController.getCustomer);
router.get('/:id/360', customerController.getCustomer360);
router.get('/:id/risk', customerController.getRisk);
router.get('/:id/revenue-at-risk', customerController.getRevenueAtRisk);
router.get('/:id/recommendations', customerController.getRecommendations);
router.get('/:id/outreach-preview', customerController.getOutreachPreview);
router.post(
  '/:id/suppress',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  customerController.suppress
);

module.exports = router;
