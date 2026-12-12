const express = require('express');
const { getWeeklyBoard } = require('../controllers/weeklyBoardController');
const {
  requireAuthenticatedUser,
  requireHouseholdMember,
  requireValidHouseholdId,
} = require('../controllers/householdController');

const router = express.Router();

router.get(
  '/:householdId/chore-board',
  requireAuthenticatedUser,
  requireValidHouseholdId,
  requireHouseholdMember,
  getWeeklyBoard,
);

module.exports = router;
