const express = require('express');
const dealershipController = require('../controllers/dealershipController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', dealershipController.getDealerships);
router.get('/:id', dealershipController.getDealership);
router.get('/:id/performance', dealershipController.getDealershipPerformance);

module.exports = router;
