jest.mock('../server/db', () => ({ getPool: jest.fn() }));

const { getPool } = require('../server/db');
const { newDb } = require('pg-mem');
const {
  getProfileByUserId,
  updateProfile,
} = require('../server/services/profileService');

const USER_ID = '11111111-1111-1111-1111-111111111111';

function award(profile, id) {
  return profile.awards.find((item) => item.id === id);
}

describe('profile service', () => {
  afterEach(() => jest.resetAllMocks());

  test('calculates awards from the signed-in user’s recorded activity', async () => {
    const { Pool } = newDb().adapters.createPg();
    const pool = new Pool();
    getPool.mockReturnValue(pool);

    await pool.query(`
      CREATE TABLE households (id text PRIMARY KEY, name text);
      CREATE TABLE users (
        id text PRIMARY KEY, name text, email text, household_id text,
        household_joined_at timestamptz
      );
      CREATE TABLE chores (id text PRIMARY KEY, household_id text);
      CREATE TABLE chore_instances (
        id serial PRIMARY KEY, chore_id text, assignee_id text, status text,
        completed_at timestamptz
      );
      CREATE TABLE swap_requests (requester_id text, recipient_id text, status text);
      INSERT INTO households VALUES ('house-1', 'House A');
      INSERT INTO users VALUES
        ('avery', 'Avery', 'avery@example.com', 'house-1', '2026-10-01'),
        ('sam', 'Sam', 'sam@example.com', 'house-1', NULL),
        ('new-user', 'New User', 'new@example.com', NULL, NULL),
        ('former-member', 'Former Member', 'former@example.com', NULL, '2026-10-01'),
        ('pending-recipient', 'Pending Recipient', 'pending@example.com', 'house-1', NULL);
      INSERT INTO chores VALUES ('dishes', 'house-1'), ('other-chore', 'house-2');
      INSERT INTO chore_instances (chore_id, assignee_id, status, completed_at)
      VALUES
        ('dishes', 'avery', 'complete', NULL),
        ('dishes', 'avery', 'completed', NULL),
        ('dishes', 'avery', 'assigned', NULL),
        ('dishes', 'sam', 'complete', '2026-12-13'),
        ('other-chore', 'avery', 'complete', '2026-12-13');
      INSERT INTO swap_requests VALUES
        ('sam', 'avery', 'declined'),
        ('sam', 'avery', 'pending'),
        ('sam', 'avery', 'cancelled'),
        ('sam', 'pending-recipient', 'pending'),
        ('sam', 'pending-recipient', 'cancelled'),
        ('avery', 'sam', 'accepted');
    `);

    const newProfile = await getProfileByUserId('new-user');
    expect(newProfile.household).toBeNull();
    expect(newProfile.completedChoreCount).toBe(0);
    expect(newProfile.awards).toHaveLength(7);
    expect(newProfile.awards.every((item) => !item.unlocked)).toBe(true);
    const formerMember = await getProfileByUserId('former-member');
    expect(award(formerMember, 'household-member').unlocked).toBe(true);

    const profile = await getProfileByUserId('avery');
    expect(profile.completedChoreCount).toBe(2);
    expect(award(profile, 'first-chore').unlocked).toBe(true);
    expect(award(profile, 'household-member').unlocked).toBe(true);
    expect(award(profile, 'decline-swap').unlocked).toBe(true);
    expect(award(profile, 'accept-swap').unlocked).toBe(false);
    const sam = await getProfileByUserId('sam');
    expect(award(sam, 'accept-swap').unlocked).toBe(true);
    expect(award(sam, 'decline-swap').unlocked).toBe(false);
    const pendingRecipient = await getProfileByUserId('pending-recipient');
    expect(award(pendingRecipient, 'accept-swap').unlocked).toBe(false);
    expect(award(pendingRecipient, 'decline-swap').unlocked).toBe(false);

    await pool.query(`
      INSERT INTO chore_instances (chore_id, assignee_id, status, completed_at)
      VALUES
        ('dishes', 'avery', 'complete', '2026-12-07T00:00:00Z'),
        ('dishes', 'avery', 'complete', '2026-12-08'),
        ('dishes', 'avery', 'complete', '2026-12-09'),
        ('dishes', 'avery', 'complete', '2026-12-10'),
        ('dishes', 'avery', 'complete', '2026-12-11'),
        ('dishes', 'avery', 'complete', '2026-12-12'),
        ('dishes', 'avery', 'complete', '2026-12-12T23:59:59Z'),
        ('dishes', 'avery', 'complete', '2026-12-14T00:00:00Z');
    `);
    const ten = await getProfileByUserId('avery');
    expect(ten.completedChoreCount).toBe(10);
    expect(award(ten, 'ten-chores').unlocked).toBe(true);
    expect(award(ten, 'twenty-five-chores')).toMatchObject({
      unlocked: false,
      progress: { current: 10, target: 25 },
    });
    expect(award(ten, 'full-week').unlocked).toBe(false);

    await pool.query(`
      UPDATE chore_instances SET completed_at = '2026-12-13T23:59:59Z'
      WHERE assignee_id = 'avery' AND completed_at = '2026-12-14T00:00:00Z';
    `);
    expect(award(await getProfileByUserId('avery'), 'full-week').unlocked).toBe(
      true,
    );

    await pool.query(`
      UPDATE chore_instances SET completed_at = NULL, status = 'assigned'
      WHERE assignee_id = 'avery' AND completed_at = '2026-12-13T23:59:59Z';
    `);
    const undone = await getProfileByUserId('avery');
    expect(award(undone, 'full-week').unlocked).toBe(false);
    expect(award(undone, 'ten-chores').unlocked).toBe(false);

    for (let count = 0; count < 16; count++) {
      await pool.query(`
        INSERT INTO chore_instances (chore_id, assignee_id, status)
        VALUES ('dishes', 'avery', 'complete');
      `);
    }
    const twentyFive = await getProfileByUserId('avery');
    expect(twentyFive.completedChoreCount).toBe(25);
    expect(award(twentyFive, 'twenty-five-chores').unlocked).toBe(true);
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
            completionTimes: [null],
            acceptedSwap: false,
            declinedSwap: false,
          },
        ],
      });
    getPool.mockReturnValue({ query });

    await expect(
      updateProfile(USER_ID, { email: 'new@example.com' }),
    ).resolves.toMatchObject({
      email: 'new@example.com',
      awards: expect.arrayContaining([
        expect.objectContaining({ id: 'first-chore', unlocked: false }),
      ]),
    });
    expect(query.mock.calls[0][0]).toMatch(/SET email = \$1/);
    expect(query.mock.calls[0][1]).toEqual(['new@example.com', USER_ID]);
  });
});
