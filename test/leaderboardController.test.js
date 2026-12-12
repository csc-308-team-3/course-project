jest.mock('../server/services/leaderboardService', () => ({
  LeaderboardServiceError: class LeaderboardServiceError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  },
  getLeaderboard: jest.fn(),
}));

const leaderboardService = require('../server/services/leaderboardService');
const {
  getLeaderboard,
} = require('../server/controllers/leaderboardController');

const HOUSEHOLD_ID = '11111111-1111-1111-1111-111111111111';

function response() {
  const result = {};
  result.status = jest.fn().mockReturnValue(result);
  result.json = jest.fn().mockReturnValue(result);
  return result;
}

describe('leaderboard controller', () => {
  afterEach(() => jest.resetAllMocks());

  test('returns the signed-in household leaderboard', async () => {
    leaderboardService.getLeaderboard.mockResolvedValue({
      householdName: 'House A',
      members: [],
    });
    const result = response();

    await getLeaderboard(
      { params: { householdId: HOUSEHOLD_ID }, session: { userId: 'user-1' } },
      result,
    );

    expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
      'user-1',
      HOUSEHOLD_ID,
    );
    expect(result.status).toHaveBeenCalledWith(200);
  });

  test('rejects an invalid household id before calling the service', async () => {
    const result = response();
    await getLeaderboard({ params: { householdId: 'not-a-uuid' } }, result);

    expect(result.status).toHaveBeenCalledWith(400);
    expect(leaderboardService.getLeaderboard).not.toHaveBeenCalled();
  });

  test('returns the service permission error', async () => {
    leaderboardService.getLeaderboard.mockRejectedValue(
      new leaderboardService.LeaderboardServiceError(403, 'Not allowed.'),
    );
    const result = response();

    await getLeaderboard(
      { params: { householdId: HOUSEHOLD_ID }, session: { userId: 'user-1' } },
      result,
    );

    expect(result.status).toHaveBeenCalledWith(403);
    expect(result.json).toHaveBeenCalledWith({ error: 'Not allowed.' });
  });
});
