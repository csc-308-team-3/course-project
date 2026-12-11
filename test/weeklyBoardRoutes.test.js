jest.mock('../server/db', () => ({ getPool: jest.fn() }));

const express = require('express');
const { once } = require('node:events');
const { getPool } = require('../server/db');
const weeklyBoardRoutes = require('../server/routes/weeklyBoardRoutes');

const HOUSEHOLD_ID = '22222222-2222-2222-2222-222222222222';
const OTHER_HOUSEHOLD_ID = '99999999-9999-9999-9999-999999999999';
const BOARD_PATH = `/api/households/${HOUSEHOLD_ID}/chore-board?weekStart=2026-12-07`;

async function requestBoardAs(user) {
  const app = express();

  // Test-only substitute for session authentication.
  app.use((request, response, next) => {
    request.user = user;
    next();
  });
  app.use('/api/households', weeklyBoardRoutes);

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  try {
    const { port } = server.address();
    return await fetch(`http://127.0.0.1:${port}${BOARD_PATH}`);
  } finally {
    server.close();
  }
}

describe('GET /api/households/:householdId/chore-board access', () => {
  test.each([
    ['rejects signed-out users', null, 401],
    ['rejects members of another household', OTHER_HOUSEHOLD_ID, 403],
    ['allows household members', HOUSEHOLD_ID, 200],
  ])('%s', async (_name, householdId, expectedStatus) => {
    const query = jest.fn().mockResolvedValue({ rows: [] });
    getPool.mockReturnValue({ query });

    const user = householdId && { id: 'user-1', householdId };
    const response = await requestBoardAs(user);

    expect(response.status).toBe(expectedStatus);
    expect(query).toHaveBeenCalledTimes(expectedStatus === 200 ? 1 : 0);
  });
});
