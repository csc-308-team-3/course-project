jest.mock('../server/db', () => ({
  getPool: jest.fn(),
}));

const { getPool } = require('../server/db');
const householdService = require('../server/services/householdService');

const HOUSEHOLD_ID = '11111111-1111-1111-1111-111111111111';
const USER_ID = '22222222-2222-2222-2222-222222222222';

const { HouseholdServiceError } = householdService;

const collision = () =>
  Object.assign(new Error('duplicate invite code'), { code: '23505' });

// Builds a fake transaction client. Each rule is [pattern, reply]; a reply can
// be rows, a function of the call count, or an error to throw.
function scriptedClient(rules) {
  const calls = new Map();

  const query = jest.fn(async (sql) => {
    if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql)) return { rows: [] };

    const rule = rules.find(([pattern]) => pattern.test(sql));
    if (!rule) throw new Error(`Unexpected query: ${sql}`);

    const count = (calls.get(rule) ?? 0) + 1;
    calls.set(rule, count);

    const reply = typeof rule[1] === 'function' ? rule[1](count) : rule[1];
    if (reply instanceof Error) throw reply;
    return { rows: reply };
  });

  const client = { query, release: jest.fn() };
  getPool.mockReturnValue({ connect: async () => client, query });
  return client;
}

const callsMatching = (client, pattern) =>
  client.query.mock.calls.filter(([sql]) => pattern.test(sql));

async function expectHouseholdError(promise, status, message) {
  const error = await promise.catch((caught) => caught);

  expect(error).toBeInstanceOf(HouseholdServiceError);
  expect(error.status).toBe(status);
  expect(error.message).toBe(message);
}

const household = (memberId = USER_ID) => [
  { id: HOUSEHOLD_ID, name: 'Roommates', inviteCode: 'ABCDE12345', memberId },
];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('creating a household when invite codes collide', () => {
  const rules = (insertReply) => [
    [/SELECT household_id FROM users/, [{ household_id: null }]],
    [/INSERT INTO households/, insertReply],
    [/UPDATE users/, []],
    [/FROM households/, household()],
  ];

  test('retries with a new code and succeeds', async () => {
    const client = scriptedClient(
      rules((attempt) =>
        attempt === 1 ? collision() : [{ id: HOUSEHOLD_ID }],
      ),
    );

    const created = await householdService.createHousehold(USER_ID, {
      name: 'Roommates',
    });

    expect(created.id).toBe(HOUSEHOLD_ID);
    const inserts = callsMatching(client, /INSERT INTO households/);
    expect(inserts).toHaveLength(2);
    expect(inserts[0][1][2]).not.toBe(inserts[1][1][2]);
  });

  test('gives up after three collisions', async () => {
    const client = scriptedClient(rules(() => collision()));

    await expect(
      householdService.createHousehold(USER_ID, { name: 'Roommates' }),
    ).rejects.toMatchObject({ code: '23505' });
    expect(callsMatching(client, /INSERT INTO households/)).toHaveLength(3);
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  test('does not retry other database errors', async () => {
    const failure = new Error('disk full');
    const client = scriptedClient(rules(failure));

    await expect(
      householdService.createHousehold(USER_ID, { name: 'Roommates' }),
    ).rejects.toBe(failure);
    expect(callsMatching(client, /INSERT INTO households/)).toHaveLength(1);
  });

  test('requires a signed-in user who still exists', async () => {
    scriptedClient([[/SELECT household_id FROM users/, []]]);

    await expectHouseholdError(
      householdService.createHousehold(USER_ID, { name: 'Roommates' }),
      401,
      'Authentication is required.',
    );
  });
});

describe('rotating an invite code', () => {
  const member = [
    /SELECT household_id FROM users/,
    [{ household_id: HOUSEHOLD_ID }],
  ];

  test('retries when the new code collides', async () => {
    const client = scriptedClient([
      member,
      [
        /UPDATE households SET invite_code/,
        (n) => (n === 1 ? collision() : []),
      ],
      [/FROM households/, household()],
    ]);

    const rotated = await householdService.rotateInviteCode(
      USER_ID,
      HOUSEHOLD_ID,
    );

    expect(rotated.id).toBe(HOUSEHOLD_ID);
    expect(callsMatching(client, /UPDATE households/)).toHaveLength(2);
  });

  test('gives up after three collisions', async () => {
    const client = scriptedClient([
      member,
      [/UPDATE households SET invite_code/, () => collision()],
      [/FROM households/, household()],
    ]);

    await expect(
      householdService.rotateInviteCode(USER_ID, HOUSEHOLD_ID),
    ).rejects.toMatchObject({ code: '23505' });
    expect(callsMatching(client, /UPDATE households/)).toHaveLength(3);
  });

  test('does not retry other database errors', async () => {
    const failure = new Error('timeout');
    const client = scriptedClient([
      member,
      [/UPDATE households SET invite_code/, failure],
      [/FROM households/, household()],
    ]);

    await expect(
      householdService.rotateInviteCode(USER_ID, HOUSEHOLD_ID),
    ).rejects.toBe(failure);
    expect(callsMatching(client, /UPDATE households/)).toHaveLength(1);
  });

  test('only members can rotate the code', async () => {
    scriptedClient([
      [/SELECT household_id FROM users/, [{ household_id: null }]],
    ]);

    await expectHouseholdError(
      householdService.rotateInviteCode(USER_ID, HOUSEHOLD_ID),
      403,
      'You are not a member of this household.',
    );
  });

  test('reports a household that no longer exists', async () => {
    scriptedClient([member, [/FROM households/, []]]);

    await expectHouseholdError(
      householdService.rotateInviteCode(USER_ID, HOUSEHOLD_ID),
      404,
      'Household not found.',
    );
  });
});

describe('other household edge cases', () => {
  test('leaving a household that no longer exists is a 404', async () => {
    const client = scriptedClient([
      [/SELECT household_id FROM users/, [{ household_id: HOUSEHOLD_ID }]],
      [/SELECT id FROM households/, []],
    ]);

    await expectHouseholdError(
      householdService.leaveHousehold(USER_ID, HOUSEHOLD_ID),
      404,
      'Household not found.',
    );
    expect(callsMatching(client, /UPDATE users/)).toHaveLength(0);
  });

  test('a household with no members has an empty member list', async () => {
    scriptedClient([
      [/SELECT household_id FROM users/, [{ household_id: HOUSEHOLD_ID }]],
      [/FROM households/, household(null)],
    ]);

    const current = await householdService.getCurrentHousehold(USER_ID);

    expect(current.members).toEqual([]);
  });
});
