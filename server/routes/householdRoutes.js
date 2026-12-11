const express = require('express');
const {
  createChore,
  getChoreInstanceDetails,
  setChoreInstanceCompletion,
} = require('../controllers/choreController');
const {
  createHousehold,
  getCurrentHousehold,
  joinHousehold,
  leaveHousehold,
  requireAuthenticatedUser,
  requireValidHouseholdId,
  rotateInviteCode,
} = require('../controllers/householdController');

const router = express.Router();

router.use(requireAuthenticatedUser);

router.post('/:householdId/chores', requireValidHouseholdId, createChore);
router.get(
  '/:householdId/chore-instances/:instanceId',
  requireValidHouseholdId,
  getChoreInstanceDetails,
);
router.patch(
  '/:householdId/chore-instances/:instanceId/completion',
  requireValidHouseholdId,
  setChoreInstanceCompletion,
);
router.post('/', createHousehold);
router.get('/me', getCurrentHousehold);
router.post('/join', joinHousehold);
router.post('/:householdId/leave', requireValidHouseholdId, leaveHousehold);
router.post(
  '/:householdId/invite-code',
  requireValidHouseholdId,
  rotateInviteCode,
);

module.exports = router;
