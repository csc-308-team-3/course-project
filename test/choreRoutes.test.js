jest.mock('../server/services/choreService', () => {
  const actual = jest.requireActual('../server/services/choreService');

  return {
    ...actual,
    createChore: jest.fn(),
    getChoreInstanceDetails: jest.fn(),
    setChoreInstanceCompletion: jest.fn(),
  };
});

const express = require('express');
const { once } = require('node:events');
const choreService = require('../server/services/choreService');
const householdRoutes = require('../server/routes/householdRoutes');

const USER_ID = '11111111-1111-1111-1111-111111111111';
const HOUSEHOLD_ID = '22222222-2222-2222-2222-222222222222';
const ASSIGNEE_ID = '33333333-3333-3333-3333-333333333333';
const INSTANCE_ID = '44444444-4444-4444-4444-444444444444';

const body = {
  title: 'Wash dishes',
  category: 'Kitchen',
  instructions: 'Wash and put away the dishes.',
  assigneeId: ASSIGNEE_ID,
  dueDate: '2026-10-26',
  recurrenceFrequency: 'one-time',
  recurrenceStartDate: null,
  estimatedDuration: 15,
  dueTime: '18:30',
};

let server;
let baseUrl;
let authenticatedUser;

beforeEach(async () => {
  jest.resetAllMocks();
  authenticatedUser = null;

  const app = express();
  app.use(express.json());

  // Test-only substitute for session authentication.
  app.use((request, response, next) => {
    if (authenticatedUser) {
      request.user = authenticatedUser;
    }

    next();
  });

  app.use('/api/households', householdRoutes);

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });

      server.closeAllConnections();
    });
  }
});

function postChore(householdId = HOUSEHOLD_ID, payload = body) {
  return fetch(`${baseUrl}/api/households/${householdId}/chores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

function getChoreDetails(householdId = HOUSEHOLD_ID, instanceId = INSTANCE_ID) {
  return fetch(
    `${baseUrl}/api/households/${householdId}/chore-instances/${instanceId}`,
  );
}

function patchCompletion(payload, instanceId = INSTANCE_ID) {
  return fetch(
    `${baseUrl}/api/households/${HOUSEHOLD_ID}/chore-instances/${instanceId}/completion`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
}

test('requires session authentication to update completion', async () => {
  expect((await patchCompletion({ completed: true })).status).toBe(401);
  expect(choreService.setChoreInstanceCompletion).not.toHaveBeenCalled();
});

test('validates the completion flag and instance ID before writing', async () => {
  authenticatedUser = { id: USER_ID };
  expect((await patchCompletion({ completed: 'true' })).status).toBe(400);
  expect((await patchCompletion({ completed: true }, 'invalid')).status).toBe(
    400,
  );
  expect(choreService.setChoreInstanceCompletion).not.toHaveBeenCalled();
});

test('passes the desired completion state through the authenticated route', async () => {
  authenticatedUser = { id: USER_ID };
  choreService.setChoreInstanceCompletion.mockResolvedValue({
    status: 'assigned',
  });
  const response = await patchCompletion({ completed: false });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'assigned' });
  expect(choreService.setChoreInstanceCompletion).toHaveBeenCalledWith(
    USER_ID,
    HOUSEHOLD_ID,
    INSTANCE_ID,
    false,
  );
});

test('rejects unauthenticated requests with 401', async () => {
  const response = await postChore();

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({
    error: 'Authentication is required.',
  });
  expect(choreService.createChore).not.toHaveBeenCalled();
});

test('rejects an invalid household ID before reaching the service', async () => {
  authenticatedUser = { id: USER_ID };

  const response = await postChore('not-a-uuid');

  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: 'A valid household ID is required.',
  });
  expect(choreService.createChore).not.toHaveBeenCalled();
});

test('returns 201 for a valid authenticated creation request', async () => {
  authenticatedUser = { id: USER_ID };
  const result = {
    chore: { id: 'created-chore', householdId: HOUSEHOLD_ID },
    instance: { id: 'created-instance' },
  };
  choreService.createChore.mockResolvedValue(result);

  const response = await postChore();

  expect(response.status).toBe(201);
  expect(await response.json()).toEqual(result);
  expect(choreService.createChore).toHaveBeenCalledWith(USER_ID, HOUSEHOLD_ID, {
    ...body,
    completionPoints: 10,
  });
});

test.each([9, 101, 10.5, '50', null])(
  'rejects invalid completion points %p',
  async (completionPoints) => {
    authenticatedUser = { id: USER_ID };
    const response = await postChore(HOUSEHOLD_ID, {
      ...body,
      completionPoints,
    });
    expect(response.status).toBe(400);
    expect((await response.json()).details).toContain(
      'completionPoints must be an integer between 10 and 100.',
    );
    expect(choreService.createChore).not.toHaveBeenCalled();
  },
);

test('returns validation errors through the HTTP endpoint', async () => {
  authenticatedUser = { id: USER_ID };

  const response = await postChore(HOUSEHOLD_ID, {
    ...body,
    title: '',
  });

  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: 'Invalid chore.',
    details: expect.arrayContaining(['title must be a non-empty string.']),
  });
  expect(choreService.createChore).not.toHaveBeenCalled();
});

test('returns 403 when the service rejects household membership', async () => {
  authenticatedUser = { id: USER_ID };
  choreService.createChore.mockRejectedValue(
    new choreService.ChoreServiceError(
      403,
      'You are not a member of this household.',
    ),
  );

  const response = await postChore();

  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({
    error: 'You are not a member of this household.',
  });
});

test('rejects an unauthenticated chore-detail request with 401', async () => {
  const response = await getChoreDetails();

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({
    error: 'Authentication is required.',
  });
  expect(choreService.getChoreInstanceDetails).not.toHaveBeenCalled();
});

test('rejects an invalid household ID for a chore-detail request', async () => {
  authenticatedUser = { id: USER_ID };

  const response = await getChoreDetails('not-a-uuid');

  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: 'A valid household ID is required.',
  });
  expect(choreService.getChoreInstanceDetails).not.toHaveBeenCalled();
});

test('returns details for a valid authenticated chore-detail request', async () => {
  authenticatedUser = { id: USER_ID };
  const chore = {
    instanceId: INSTANCE_ID,
    choreId: 'created-chore',
    title: 'Wash dishes',
  };
  choreService.getChoreInstanceDetails.mockResolvedValue(chore);

  const response = await getChoreDetails();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ chore });
  expect(choreService.getChoreInstanceDetails).toHaveBeenCalledWith(
    USER_ID,
    HOUSEHOLD_ID,
    INSTANCE_ID,
  );
});

test('returns a service error through the chore-detail endpoint', async () => {
  authenticatedUser = { id: USER_ID };
  choreService.getChoreInstanceDetails.mockRejectedValue(
    new choreService.ChoreServiceError(404, 'Chore not found.'),
  );

  const response = await getChoreDetails();

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({
    error: 'Chore not found.',
  });
});
