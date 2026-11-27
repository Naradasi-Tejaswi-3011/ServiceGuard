const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/overview', analyticsController.getOverview);
router.get('/retention', analyticsController.getRetention);
router.get('/revenue', analyticsController.getRevenue);
router.get('/campaigns', analyticsController.getCampaigns);
router.get('/model', analyticsController.getModel);
router.get('/export', analyticsController.exportData);

module.exports = router;
