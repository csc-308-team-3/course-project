jest.mock('../server/db', () => ({ getPool: jest.fn() }));

const { getPool } = require('../server/db');
const {
  getLeaderboard,
  LeaderboardServiceError,
} = require('../server/services/leaderboardService');

const HOUSEHOLD_A = '11111111-1111-1111-1111-111111111111';
const HOUSEHOLD_B = '22222222-2222-2222-2222-222222222222';
const USER_A = '33333333-3333-3333-3333-333333333333';

describe('leaderboard service', () => {
  afterEach(() => jest.resetAllMocks());

  test('returns score-based, sorted ranks and preserves ties', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ household_id: HOUSEHOLD_A }] })
      .mockResolvedValueOnce({ rows: [{ name: 'House A' }] })
      .mockResolvedValueOnce({
        rows: [
          { id: 'u2', name: 'Alex', score: 50, rank: '1' },
          { id: 'u3', name: 'Bea', score: 50, rank: '1' },
          { id: 'u1', name: 'Casey', score: 10, rank: '3' },
        ],
      });
    getPool.mockReturnValue({ query });

    await expect(getLeaderboard(USER_A, HOUSEHOLD_A)).resolves.toEqual({
      householdName: 'House A',
      members: [
        { id: 'u2', name: 'Alex', points: 50, rank: 1 },
        { id: 'u3', name: 'Bea', points: 50, rank: 1 },
        { id: 'u1', name: 'Casey', points: 10, rank: 3 },
      ],
    });

    const memberQuery = query.mock.calls[2][0];
    expect(memberQuery).toMatch(/RANK\(\) OVER \(ORDER BY score DESC\)/);
    expect(memberQuery).toMatch(/ORDER BY score DESC, name ASC/);
  });

  test('blocks a user from reading a different household leaderboard', async () => {
    const query = jest.fn().mockResolvedValue({
      rows: [{ household_id: HOUSEHOLD_A }],
    });
    getPool.mockReturnValue({ query });

    await expect(getLeaderboard(USER_A, HOUSEHOLD_B)).rejects.toMatchObject({
      status: 403,
      message: 'You are not a member of this household.',
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  test('requires an authenticated user before querying the database', async () => {
    await expect(getLeaderboard(undefined, HOUSEHOLD_A)).rejects.toBeInstanceOf(
      LeaderboardServiceError,
    );
    expect(getPool).not.toHaveBeenCalled();
  });
});
