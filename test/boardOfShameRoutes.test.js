jest.mock('../server/services/boardOfShameService', () => ({
  getBoardOfShame: jest.fn(),
}));

const express = require('express');
const { once } = require('node:events');
const boardOfShameService = require('../server/services/boardOfShameService');
const boardOfShameRoutes = require('../server/routes/boardOfShameRoutes');

const USER_ID = '11111111-1111-1111-1111-111111111111';
const HOUSEHOLD_ID = '22222222-2222-2222-2222-222222222222';
const OTHER_HOUSEHOLD_ID = '99999999-9999-9999-9999-999999999999';

let server;
let baseUrl;
let authenticatedUser;

beforeEach(async () => {
  jest.resetAllMocks();
  authenticatedUser = null;

  const app = express();

  // Test-only substitute for session authentication.
  app.use((request, response, next) => {
    if (authenticatedUser) {
      request.user = authenticatedUser;
    }

    next();
  });

  app.use('/api/households', boardOfShameRoutes);

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
});

function getBoard(householdId) {
  return fetch(`${baseUrl}/api/households/${householdId}/board-of-shame`);
}

describe('GET /api/households/:householdId/board-of-shame', () => {
  test('returns 401 when nobody is logged in', async () => {
    const response = await getBoard(HOUSEHOLD_ID);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: 'Authentication is required.',
    });
    expect(boardOfShameService.getBoardOfShame).not.toHaveBeenCalled();
  });

  test('returns 403 for a member of a different household', async () => {
    authenticatedUser = { id: USER_ID, householdId: OTHER_HOUSEHOLD_ID };

    const response = await getBoard(HOUSEHOLD_ID);

    expect(response.status).toBe(403);
    expect(boardOfShameService.getBoardOfShame).not.toHaveBeenCalled();
  });

  test('returns 403 for a malformed household id', async () => {
    authenticatedUser = { id: USER_ID, householdId: HOUSEHOLD_ID };

    const response = await getBoard('not-a-real-id');

    expect(response.status).toBe(403);
    expect(boardOfShameService.getBoardOfShame).not.toHaveBeenCalled();
  });

  test("returns the household's missed chores to a member", async () => {
    authenticatedUser = { id: USER_ID, householdId: HOUSEHOLD_ID };
    const missedChores = [
      {
        choreInstanceId: '33333333-3333-3333-3333-333333333333',
        title: 'Take out trash',
        userId: USER_ID,
        userName: 'Alex',
        missedAt: '2026-11-04T12:00:00.000Z',
        completedAt: null,
      },
    ];
    boardOfShameService.getBoardOfShame.mockResolvedValue(missedChores);

    const response = await getBoard(HOUSEHOLD_ID);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      householdId: HOUSEHOLD_ID,
      missedChores,
    });
    expect(boardOfShameService.getBoardOfShame).toHaveBeenCalledWith(
      HOUSEHOLD_ID,
    );
  });

  test('only supports GET requests', async () => {
    authenticatedUser = { id: USER_ID, householdId: HOUSEHOLD_ID };

    const response = await fetch(
      `${baseUrl}/api/households/${HOUSEHOLD_ID}/board-of-shame`,
      { method: 'POST' },
    );

    expect(response.status).toBe(404);
    expect(boardOfShameService.getBoardOfShame).not.toHaveBeenCalled();
  });
});
