jest.mock('../server/db', () => ({ getPool: jest.fn() }));

const { getPool } = require('../server/db');
const {
  getProfileByUserId,
  updateProfile,
} = require('../server/services/profileService');

const USER_ID = '11111111-1111-1111-1111-111111111111';

describe('profile service', () => {
  afterEach(() => jest.resetAllMocks());

  test('returns only completed chores in the computed completion count', async () => {
    const query = jest.fn().mockResolvedValue({
      rows: [
        {
          id: USER_ID,
          name: 'Avery',
          email: 'avery@example.com',
          householdId: 'house-1',
          householdName: 'House A',
          householdJoinedAt: '2026-10-01T00:00:00.000Z',
          completedChoreCount: 4,
        },
      ],
    });
    getPool.mockReturnValue({ query });

    await expect(getProfileByUserId(USER_ID)).resolves.toEqual({
      id: USER_ID,
      name: 'Avery',
      email: 'avery@example.com',
      household: {
        id: 'house-1',
        name: 'House A',
        joinedAt: '2026-10-01T00:00:00.000Z',
      },
      completedChoreCount: 4,
    });

    const profileQuery = query.mock.calls[0][0];
    expect(profileQuery).toMatch(/completed_at IS NOT NULL/);
    expect(profileQuery).toMatch(/status IN \('complete', 'completed'\)/);
    expect(query.mock.calls[0][1]).toEqual([USER_ID]);
  });

  test('returns a no-household profile and zero completions', async () => {
    getPool.mockReturnValue({
      query: jest.fn().mockResolvedValue({
        rows: [
          {
            id: USER_ID,
            name: 'Avery',
            email: 'avery@example.com',
            householdId: null,
            householdName: null,
            householdJoinedAt: null,
            completedChoreCount: 0,
          },
        ],
      }),
    });

    await expect(getProfileByUserId(USER_ID)).resolves.toMatchObject({
      household: null,
      completedChoreCount: 0,
    });
  });

  test('updates only submitted fields and reloads the profile', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: USER_ID }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: USER_ID,
            name: 'Avery',
            email: 'new@example.com',
            householdId: null,
            completedChoreCount: 0,
          },
        ],
      });
    getPool.mockReturnValue({ query });

    await expect(
      updateProfile(USER_ID, { email: 'new@example.com' }),
    ).resolves.toMatchObject({
      email: 'new@example.com',
    });
    expect(query.mock.calls[0][0]).toMatch(/SET email = \$1/);
    expect(query.mock.calls[0][1]).toEqual(['new@example.com', USER_ID]);
  });
});
