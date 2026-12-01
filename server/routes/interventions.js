const express = require('express');
const interventionController = require('../controllers/interventionController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(
  protect,
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ADVISOR)
);

router.post(
  '/generate',
  interventionController.generateRecommendations
);
router.get('/', interventionController.getRecommendations);
router.get('/recommendations', interventionController.getRecommendations);
router.get('/:id', interventionController.getRecommendation);
router.post(
  '/:id/approve',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  interventionController.approve
);
router.post(
  '/:id/draft',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ADVISOR),
  interventionController.saveDraft
);
router.post(
  '/:id/send',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  interventionController.send
);
router.post(
  '/:id/suppress',
  requireRole(ROLES.ADMIN, ROLES.SERVICE_MANAGER),
  interventionController.suppress
);

module.exports = router;
