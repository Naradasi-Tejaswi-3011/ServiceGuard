const express = require('express');
const dataController = require('../controllers/dataController');
const User = require('../models/User');
const { protect, optionalAuth, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

// Allow seed without token only when database has no users (e.g. fresh DB or after reset)
const seedGuard = async (req, res, next) => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      return next();
    }
    return protect(req, res, (err) => {
      if (err) return next(err);
      return requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER)(req, res, next);
    });
  } catch (err) {
    return next(err);
  }
};

router.post('/seed', seedGuard, dataController.seed);
router.post(
  '/reset',
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  dataController.reset
);
router.get('/status', optionalAuth, dataController.status);
router.get('/dictionary', optionalAuth, dataController.dictionary);

module.exports = router;
