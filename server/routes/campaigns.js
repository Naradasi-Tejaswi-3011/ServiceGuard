const express = require('express');
const campaignController = require('../controllers/campaignController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(protect, requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER));

router.get('/', campaignController.getCampaigns);
router.get('/preview', campaignController.previewCampaignAudience);
router.post(
  '/',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  campaignController.createCampaign
);
router.get('/:id', campaignController.getCampaign);
router.post(
  '/:id/launch',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  campaignController.launchCampaign
);
router.get('/:id/performance', campaignController.getCampaignPerformance);
router.get('/:id/responses', campaignController.getCampaignResponses);

module.exports = router;
