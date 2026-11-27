const express = require('express');
const recoveryController = require('../controllers/recoveryController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/summary', recoveryController.getSummary);
router.get('/campaigns', recoveryController.getCampaigns);
router.get('/interventions', recoveryController.getInterventions);
router.get('/store-performance', recoveryController.getStorePerformance);
router.get('/control-vs-treatment', recoveryController.getControlVsTreatment);

module.exports = router;
