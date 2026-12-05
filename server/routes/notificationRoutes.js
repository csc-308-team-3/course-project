const express = require('express');
const {
  createDueSoonReminders,
  getPreferences,
  updatePreferences,
} = require('../controllers/notificationController');
const {
  requireAuthenticatedUser,
} = require('../controllers/householdController');

const router = express.Router();
router.use(requireAuthenticatedUser);

router.get('/preferences', getPreferences);
router.put('/preferences', updatePreferences);
router.post('/due-soon', createDueSoonReminders);

module.exports = router;
