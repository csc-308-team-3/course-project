jest.mock('../server/db', () => ({ getPool: jest.fn() }));

const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const express = require('express');
const { DataType, newDb } = require('pg-mem');
const { getPool } = require('../server/db');
const choreSwapRequestRoutes = require('../server/routes/choreSwapRequestRoutes');

const householdId = randomUUID();
const otherHouseholdId = randomUUID();
const requesterId = randomUUID();
const recipientId = randomUUID();
const roommateId = randomUUID();
const outsiderId = randomUUID();
const choreId = randomUUID();
const instanceId = randomUUID();
const requestsPath = `/${householdId}/chore-swap-requests`;
const createPath = `/${householdId}/chore-instances/${instanceId}/chore-swap-requests`;

let server;
let pool;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  // Supply the session identity while exercising the real router and services.
  app.use((req, _res, next) => {
    const id = req.get('x-test-user');
    if (id) req.user = { id };
    next();
  });
  app.use(choreSwapRequestRoutes);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
});

afterAll(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

beforeEach(async () => {
  const database = newDb();
  database.public.registerFunction({
    name: 'gen_random_uuid',
    returns: DataType.uuid,
    implementation: randomUUID,
  });
  database.public.registerFunction({
    name: 'to_char',
    args: [DataType.date, DataType.text],
    returns: DataType.text,
    implementation: (date) => date.toISOString().slice(0, 10),
  });
  const { Pool } = database.adapters.createPg();
  pool = new Pool();
  const query = pool.query.bind(pool);
  // pg-mem parses FOR UPDATE but does not support its table target.
  pool.query = (sql, values) =>
    query(sql.replace('FOR UPDATE OF swap_requests', 'FOR UPDATE'), values);
  getPool.mockReturnValue(pool);

  for (const file of ['schema.sql', 'migrations/chore-swap-requests.sql']) {
    await pool.query(
      readFileSync(path.join(__dirname, '../server', file), 'utf8'),
    );
  }

  await pool.query(
    "INSERT INTO households (id, name) VALUES ($1, 'Home'), ($2, 'Other home')",
    [householdId, otherHouseholdId],
  );
  await pool.query(
    `INSERT INTO users (id, household_id, name, email) VALUES
      ($1, $5, 'Requester', 'requester@example.com'),
      ($2, $5, 'Recipient', 'recipient@example.com'),
      ($3, $5, 'Roommate', 'roommate@example.com'),
      ($4, $6, 'Outsider', 'outsider@example.com')`,
    [
      requesterId,
      recipientId,
      roommateId,
      outsiderId,
      householdId,
      otherHouseholdId,
    ],
  );
  await pool.query(
    `INSERT INTO chores (id, household_id, title, instructions, estimated_duration, recurrence_frequency)
      VALUES ($1, $2, 'Wash dishes', 'Use soap', 15, 'none')`,
    [choreId, householdId],
  );
  await pool.query(
    `INSERT INTO chore_instances (id, chore_id, assignee_id, due_date, due_time, status)
      VALUES ($1, $2, $3, '2026-12-12', '18:00', 'assigned')`,
    [instanceId, choreId, requesterId],
  );
});

afterEach(async () => {
  await pool.end();
});

async function request(url, userId, body) {
  const headers = {};
  if (userId) headers['x-test-user'] = userId;
  if (body) headers['Content-Type'] = 'application/json';

  const response = await fetch(
    `http://127.0.0.1:${server.address().port}${url}`,
    {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  return { status: response.status, data: await response.json() };
}

async function createPendingRequest() {
  const { status, data } = await request(createPath, requesterId, {
    recipientId,
  });
  expect(status).toBe(201);
  expect(data.choreSwapRequest).toMatchObject({
    instanceId,
    requesterId,
    recipientId,
    status: 'pending',
  });
  return data.choreSwapRequest.id;
}

async function expectAssignment(assigneeId) {
  const { rows } = await pool.query(
    'SELECT assignee_id FROM chore_instances WHERE id = $1',
    [instanceId],
  );
  expect(rows).toEqual([{ assignee_id: assigneeId }]);
}

async function expectRequestStatus(id, status) {
  const { rows } = await pool.query(
    'SELECT status, responded_at FROM swap_requests WHERE id = $1',
    [id],
  );
  expect(rows).toEqual([{ status, responded_at: expect.any(Date) }]);
}

test.each([
  ['accept', 'accepted', recipientId],
  ['decline', 'declined', requesterId],
])(
  '%s resolves the request and leaves the expected assignee',
  async (action, status, assigneeId) => {
    const id = await createPendingRequest();

    expect(await request(requestsPath, recipientId)).toMatchObject({
      status: 200,
      data: {
        choreSwapRequests: [
          expect.objectContaining({
            id,
            requesterId,
            choreTitle: 'Wash dishes',
          }),
        ],
      },
    });
    expect(
      await request(`${requestsPath}/outgoing`, requesterId),
    ).toMatchObject({
      status: 200,
      data: {
        choreSwapRequests: [
          expect.objectContaining({
            id,
            recipientId,
            choreTitle: 'Wash dishes',
          }),
        ],
      },
    });

    expect(
      await request(`${requestsPath}/${id}/respond`, recipientId, { action }),
    ).toMatchObject({
      status: 200,
      data: { choreSwapRequest: { id, status } },
    });
    await expectAssignment(assigneeId);
    await expectRequestStatus(id, status);

    for (const [url, user] of [
      [requestsPath, recipientId],
      [`${requestsPath}/outgoing`, requesterId],
    ]) {
      expect(await request(url, user)).toEqual({
        status: 200,
        data: { choreSwapRequests: [] },
      });
    }
  },
);

test('the requester can cancel without reassigning the chore', async () => {
  const id = await createPendingRequest();
  expect(
    await request(`${requestsPath}/${id}/cancel`, requesterId, {}),
  ).toMatchObject({
    status: 200,
    data: { choreSwapRequest: { id, status: 'cancelled' } },
  });
  await expectAssignment(requesterId);
  await expectRequestStatus(id, 'cancelled');
  expect(await createPendingRequest()).not.toBe(id);
});

test('keeps pending swaps private and leaves unauthorized writes unapplied', async () => {
  const id = await createPendingRequest();
  const responsePath = `${requestsPath}/${id}/respond`;
  expect(await request(responsePath, null, { action: 'accept' })).toMatchObject(
    { status: 401 },
  );
  expect(
    await request(responsePath, roommateId, { action: 'accept' }),
  ).toMatchObject({ status: 403 });
  expect(
    await request(responsePath, outsiderId, { action: 'accept' }),
  ).toMatchObject({ status: 403 });
  expect(
    await request(`${requestsPath}/${id}/cancel`, recipientId, {}),
  ).toMatchObject({ status: 403 });

  for (const url of [requestsPath, `${requestsPath}/outgoing`]) {
    expect(await request(url, roommateId)).toEqual({
      status: 200,
      data: { choreSwapRequests: [] },
    });
    expect(await request(url, outsiderId)).toMatchObject({ status: 403 });
  }

  expect(
    (await pool.query('SELECT id, status, responded_at FROM swap_requests'))
      .rows,
  ).toEqual([{ id, status: 'pending', responded_at: null }]);
  await expectAssignment(requesterId);
});

test.each([
  [
    'completed',
    "UPDATE chore_instances SET status = 'complete', completed_at = NOW() WHERE id = $1",
    [instanceId],
    requesterId,
  ],
  [
    'reassigned',
    'UPDATE chore_instances SET assignee_id = $2 WHERE id = $1',
    [instanceId, roommateId],
    roommateId,
  ],
])(
  'saves cancellation when acceptance conflicts with a chore that was %s',
  async (_change, update, values, assigneeId) => {
    const id = await createPendingRequest();
    await pool.query(update, values);
    const responsePath = `${requestsPath}/${id}/respond`;

    expect(
      await request(responsePath, recipientId, { action: 'accept' }),
    ).toEqual({
      status: 409,
      data: { error: 'This chore swap request is no longer valid.' },
    });
    await expectAssignment(assigneeId);
    await expectRequestStatus(id, 'cancelled');

    expect(
      await request(responsePath, recipientId, { action: 'accept' }),
    ).toEqual({
      status: 409,
      data: { error: 'This chore swap request has already been resolved.' },
    });
    expect(await request(requestsPath, recipientId)).toEqual({
      status: 200,
      data: { choreSwapRequests: [] },
    });
  },
);
