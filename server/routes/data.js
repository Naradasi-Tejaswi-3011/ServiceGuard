const express = require('express');
const dataController = require('../controllers/dataController');
const { protect, optionalAuth, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.post('/seed', protect, requireRole(ROLES.ADMIN), dataController.seed);
router.post(
  '/reset',
  protect,
  requireRole(ROLES.ADMIN),
  dataController.reset
);
router.get('/status', optionalAuth, dataController.status);
router.get('/dictionary', optionalAuth, dataController.dictionary);

module.exports = router;
