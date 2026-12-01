const express = require('express');
const authController = require('../controllers/authController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.post('/register', protect, requireRole(ROLES.ADMIN), authController.register);
router.get('/users', protect, requireRole(ROLES.ADMIN), authController.listUsers);
router.post('/login', authController.login);
router.get('/me', protect, authController.getMe);
router.post('/logout', protect, authController.logout);

module.exports = router;
