jest.mock('../server/db', () => ({
  getPool: jest.fn(),
}));

const { newDb, DataType } = require('pg-mem');
const { getPool } = require('../server/db');
const service = require('../server/services/choreSwapRequestService');

const HOUSE = '11111111-1111-1111-1111-111111111111';
const OTHER_HOUSE = '22222222-2222-2222-2222-222222222222';
const ALEX = '33333333-3333-3333-3333-333333333333';
const SAM = '44444444-4444-4444-4444-444444444444';
const JORDAN = '55555555-5555-5555-5555-555555555555';
const TAYLOR = '66666666-6666-6666-6666-666666666666';
const UNKNOWN_USER = '77777777-7777-7777-7777-777777777777';
const DISHES = '88888888-8888-8888-8888-888888888888';
const OTHER_CHORE = '99999999-9999-9999-9999-999999999999';
const ALEX_DISHES = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const SAM_DISHES = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const OTHER_HOUSE_INSTANCE = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const MISSING_REQUEST = 'dddddddd-dddd-dddd-dddd-dddddddddddd';

const { ChoreSwapRequestServiceError } = service;

let pool;

beforeEach(async () => {
  jest.clearAllMocks();

  const database = newDb();
  database.public.registerFunction({
    name: 'to_char',
    args: [DataType.date, DataType.text],
    returns: DataType.text,
    implementation: (value) => new Date(value).toISOString().slice(0, 10),
  });

  const { Pool } = database.adapters.createPg();
  pool = new Pool();
  getPool.mockReturnValue(withRowLockShim(pool));

  await pool.query(`
    CREATE TABLE households (
      id uuid PRIMARY KEY,
      name text NOT NULL
    );

    CREATE TABLE users (
      id uuid PRIMARY KEY,
      household_id uuid REFERENCES households(id),
      name text NOT NULL
    );

    CREATE TABLE chores (
      id uuid PRIMARY KEY,
      household_id uuid NOT NULL REFERENCES households(id),
      title text NOT NULL
    );

    CREATE TABLE chore_instances (
      id uuid PRIMARY KEY,
      chore_id uuid NOT NULL REFERENCES chores(id),
      assignee_id uuid NOT NULL REFERENCES users(id),
      due_date date NOT NULL,
      status text NOT NULL,
      completed_at timestamp with time zone
    );

    CREATE TABLE swap_requests (
      id uuid PRIMARY KEY,
      chore_instance_id uuid NOT NULL REFERENCES chore_instances(id),
      requester_id uuid NOT NULL REFERENCES users(id),
      recipient_id uuid NOT NULL REFERENCES users(id),
      status text NOT NULL,
      requested_at timestamp with time zone NOT NULL DEFAULT NOW(),
      responded_at timestamp with time zone
    );
  `);

  await pool.query(
    `INSERT INTO households (id, name)
     VALUES ($1, 'Our House'), ($2, 'Other House')`,
    [HOUSE, OTHER_HOUSE],
  );

  await pool.query(
    `INSERT INTO users (id, household_id, name)
     VALUES ($1, $5, 'Alex'), ($2, $5, 'Sam'), ($3, $5, 'Jordan'),
            ($4, $6, 'Taylor')`,
    [ALEX, SAM, JORDAN, TAYLOR, HOUSE, OTHER_HOUSE],
  );

  await pool.query(
    `INSERT INTO chores (id, household_id, title)
     VALUES ($1, $3, 'Wash dishes'), ($2, $4, 'Vacuum')`,
    [DISHES, OTHER_CHORE, HOUSE, OTHER_HOUSE],
  );

  await addInstance(ALEX_DISHES, ALEX);
  await addInstance(SAM_DISHES, SAM);
  await addInstance(OTHER_HOUSE_INSTANCE, TAYLOR, { choreId: OTHER_CHORE });
});

afterEach(async () => {
  await pool.end();
});

// pg-mem cannot parse "FOR UPDATE OF <table>", which real Postgres needs here
// to lock only the swap request row. Locks do nothing in pg-mem anyway, so the
// tests send it a plain "FOR UPDATE" instead.
function withRowLockShim(target) {
  const rewrite = (sql) => sql.replace(/FOR UPDATE OF \w+/g, 'FOR UPDATE');

  return {
    query: (sql, params) => target.query(rewrite(sql), params),
    connect: async () => {
      const client = await target.connect();
      return {
        query: (sql, params) => client.query(rewrite(sql), params),
        release: () => client.release(),
      };
    },
  };
}

async function addInstance(
  id,
  assigneeId,
  { choreId = DISHES, status = 'pending', completedAt = null } = {},
) {
  await pool.query(
    `INSERT INTO chore_instances (
       id, chore_id, assignee_id, due_date, status, completed_at
     )
     VALUES ($1, $2, $3, '2026-12-12', $4, $5)`,
    [id, choreId, assigneeId, status, completedAt],
  );
}

async function addRequest({
  id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  instanceId = ALEX_DISHES,
  requesterId = ALEX,
  recipientId = SAM,
  status = 'pending',
} = {}) {
  await pool.query(
    `INSERT INTO swap_requests (
       id, chore_instance_id, requester_id, recipient_id, status
     )
     VALUES ($1, $2, $3, $4, $5)`,
    [id, instanceId, requesterId, recipientId, status],
  );

  return id;
}

async function assigneeOf(instanceId) {
  const result = await pool.query(
    'SELECT assignee_id FROM chore_instances WHERE id = $1',
    [instanceId],
  );
  return result.rows[0].assignee_id;
}

async function statusOf(requestId) {
  const result = await pool.query(
    'SELECT status FROM swap_requests WHERE id = $1',
    [requestId],
  );
  return result.rows[0].status;
}

async function expectServiceError(promise, status, message) {
  const error = await promise.catch((caught) => caught);

  expect(error).toBeInstanceOf(ChoreSwapRequestServiceError);
  expect(error.status).toBe(status);
  expect(error.message).toBe(message);
}

describe('createChoreSwapRequest', () => {
  test('creates a pending request for the assigned roommate', async () => {
    const created = await service.createChoreSwapRequest(
      ALEX,
      HOUSE,
      ALEX_DISHES,
      SAM,
    );

    expect(created).toMatchObject({
      instanceId: ALEX_DISHES,
      requesterId: ALEX,
      recipientId: SAM,
      status: 'pending',
    });
    expect(await statusOf(created.id)).toBe('pending');
  });

  test('rejects a request sent to yourself', async () => {
    await expectServiceError(
      service.createChoreSwapRequest(ALEX, HOUSE, ALEX_DISHES, ALEX),
      400,
      'You cannot send a chore swap request to yourself.',
    );
  });

  test('requires a known user', async () => {
    await expectServiceError(
      service.createChoreSwapRequest(UNKNOWN_USER, HOUSE, ALEX_DISHES, SAM),
      401,
      'Authentication is required.',
    );
  });

  test('rejects users from another household', async () => {
    await expectServiceError(
      service.createChoreSwapRequest(TAYLOR, HOUSE, ALEX_DISHES, SAM),
      403,
      'You are not a member of this household.',
    );
  });

  test('requires the recipient to live in the same household', async () => {
    await expectServiceError(
      service.createChoreSwapRequest(ALEX, HOUSE, ALEX_DISHES, TAYLOR),
      404,
      'Recipient is not a member of this household.',
    );
  });

  test('rejects chores from another household', async () => {
    await expectServiceError(
      service.createChoreSwapRequest(ALEX, HOUSE, OTHER_HOUSE_INSTANCE, SAM),
      404,
      'Chore instance not found.',
    );
  });

  test('only the assigned roommate can ask for a swap', async () => {
    await expectServiceError(
      service.createChoreSwapRequest(ALEX, HOUSE, SAM_DISHES, JORDAN),
      403,
      'Only the assigned roommate can request a chore swap.',
    );
  });

  test.each([
    ['complete', null],
    ['completed', null],
    ['pending', '2026-12-10T12:00:00Z'],
  ])(
    'rejects completed chores (status %s, completed_at %s)',
    async (status, completedAt) => {
      const done = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
      await addInstance(done, ALEX, { status, completedAt });

      await expectServiceError(
        service.createChoreSwapRequest(ALEX, HOUSE, done, SAM),
        409,
        'Completed chores cannot be swapped.',
      );
    },
  );

  test('allows only one pending request per chore', async () => {
    await addRequest({ recipientId: JORDAN });

    await expectServiceError(
      service.createChoreSwapRequest(ALEX, HOUSE, ALEX_DISHES, SAM),
      409,
      'This chore already has a pending chore swap request.',
    );
  });
});

describe('createChoreSwapRequest transaction handling', () => {
  function fakePool(insertError) {
    const client = {
      query: jest.fn(async (sql) => {
        if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql)) return { rows: [] };
        if (sql.includes('SELECT household_id')) {
          return { rows: [{ household_id: HOUSE }] };
        }
        if (sql.includes('SELECT id FROM users'))
          return { rows: [{ id: SAM }] };
        if (sql.includes('FROM chore_instances')) {
          return { rows: [{ assigneeId: ALEX, status: 'pending' }] };
        }
        if (sql.includes('FROM swap_requests')) return { rows: [] };
        throw insertError;
      }),
      release: jest.fn(),
    };
    getPool.mockReturnValue({ connect: async () => client });
    return client;
  }

  test('turns a unique-index race into the pending-request error', async () => {
    const client = fakePool(Object.assign(new Error('dup'), { code: '23505' }));

    await expectServiceError(
      service.createChoreSwapRequest(ALEX, HOUSE, ALEX_DISHES, SAM),
      409,
      'This chore already has a pending chore swap request.',
    );
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });

  test('rolls back and rethrows unexpected database errors', async () => {
    const failure = new Error('connection lost');
    const client = fakePool(failure);

    await expect(
      service.createChoreSwapRequest(ALEX, HOUSE, ALEX_DISHES, SAM),
    ).rejects.toBe(failure);
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.query).not.toHaveBeenCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalled();
  });
});

describe('listing chore swap requests', () => {
  beforeEach(async () => {
    await addRequest();
    await addRequest({
      id: 'abababab-abab-abab-abab-abababababab',
      instanceId: SAM_DISHES,
      requesterId: SAM,
      recipientId: ALEX,
      status: 'declined',
    });
  });

  test('incoming requests show who asked and for which chore', async () => {
    const incoming = await service.getIncomingChoreSwapRequests(SAM, HOUSE);

    expect(incoming).toHaveLength(1);
    expect(incoming[0]).toMatchObject({
      instanceId: ALEX_DISHES,
      requesterId: ALEX,
      requesterName: 'Alex',
      choreTitle: 'Wash dishes',
      dueDate: '2026-12-12',
    });
  });

  test('outgoing requests show who was asked', async () => {
    const outgoing = await service.getOutgoingChoreSwapRequests(ALEX, HOUSE);

    expect(outgoing).toHaveLength(1);
    expect(outgoing[0]).toMatchObject({
      recipientId: SAM,
      recipientName: 'Sam',
      choreTitle: 'Wash dishes',
    });
  });

  test('resolved requests are not listed', async () => {
    expect(await service.getIncomingChoreSwapRequests(ALEX, HOUSE)).toEqual([]);
    expect(await service.getOutgoingChoreSwapRequests(SAM, HOUSE)).toEqual([]);
  });

  test('non-members cannot list requests', async () => {
    await expectServiceError(
      service.getIncomingChoreSwapRequests(TAYLOR, HOUSE),
      403,
      'You are not a member of this household.',
    );
    await expectServiceError(
      service.getOutgoingChoreSwapRequests(TAYLOR, HOUSE),
      403,
      'You are not a member of this household.',
    );
  });
});

describe('respondToChoreSwapRequest', () => {
  test('accepting moves the chore to the recipient', async () => {
    const requestId = await addRequest();

    const result = await service.respondToChoreSwapRequest(
      SAM,
      HOUSE,
      requestId,
      'accept',
    );

    expect(result.status).toBe('accepted');
    expect(result.respondedAt).toBeTruthy();
    expect(await assigneeOf(ALEX_DISHES)).toBe(SAM);
  });

  test('declining keeps the chore with the requester', async () => {
    const requestId = await addRequest();

    const result = await service.respondToChoreSwapRequest(
      SAM,
      HOUSE,
      requestId,
      'decline',
    );

    expect(result.status).toBe('declined');
    expect(await assigneeOf(ALEX_DISHES)).toBe(ALEX);
  });

  test('unknown requests are not found', async () => {
    await expectServiceError(
      service.respondToChoreSwapRequest(SAM, HOUSE, MISSING_REQUEST, 'accept'),
      404,
      'Chore swap request not found.',
    );
  });

  test('only the recipient can respond', async () => {
    const requestId = await addRequest();

    await expectServiceError(
      service.respondToChoreSwapRequest(JORDAN, HOUSE, requestId, 'accept'),
      403,
      'Only the requested roommate can respond to this chore swap request.',
    );
  });

  test('resolved requests cannot be answered again', async () => {
    const requestId = await addRequest({ status: 'declined' });

    await expectServiceError(
      service.respondToChoreSwapRequest(SAM, HOUSE, requestId, 'accept'),
      409,
      'This chore swap request has already been resolved.',
    );
  });

  test('cancels the request if the chore was reassigned meanwhile', async () => {
    const requestId = await addRequest();
    await pool.query(
      'UPDATE chore_instances SET assignee_id = $1 WHERE id = $2',
      [JORDAN, ALEX_DISHES],
    );

    await expectServiceError(
      service.respondToChoreSwapRequest(SAM, HOUSE, requestId, 'accept'),
      409,
      'This chore swap request is no longer valid.',
    );
    expect(await statusOf(requestId)).toBe('cancelled');
    expect(await assigneeOf(ALEX_DISHES)).toBe(JORDAN);
  });

  test('cancels the request if the chore was completed meanwhile', async () => {
    const requestId = await addRequest();
    await pool.query(
      "UPDATE chore_instances SET status = 'complete' WHERE id = $1",
      [ALEX_DISHES],
    );

    await expectServiceError(
      service.respondToChoreSwapRequest(SAM, HOUSE, requestId, 'accept'),
      409,
      'This chore swap request is no longer valid.',
    );
    expect(await statusOf(requestId)).toBe('cancelled');
  });
});

describe('cancelChoreSwapRequest', () => {
  test('the requester can cancel a pending request', async () => {
    const requestId = await addRequest();

    const result = await service.cancelChoreSwapRequest(ALEX, HOUSE, requestId);

    expect(result.status).toBe('cancelled');
    expect(await assigneeOf(ALEX_DISHES)).toBe(ALEX);
  });

  test('only the requester can cancel', async () => {
    const requestId = await addRequest();

    await expectServiceError(
      service.cancelChoreSwapRequest(SAM, HOUSE, requestId),
      403,
      'Only the requester can cancel this chore swap request.',
    );
    expect(await statusOf(requestId)).toBe('pending');
  });

  test('resolved requests cannot be cancelled', async () => {
    const requestId = await addRequest({ status: 'accepted' });

    await expectServiceError(
      service.cancelChoreSwapRequest(ALEX, HOUSE, requestId),
      409,
      'This chore swap request has already been resolved.',
    );
  });
});
