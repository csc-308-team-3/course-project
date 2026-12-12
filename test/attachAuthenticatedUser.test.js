jest.mock('../server/db', () => ({
  getPool: jest.fn(),
}));

const { getPool } = require('../server/db');
const {
  attachAuthenticatedUser,
} = require('../server/middleware/attachAuthenticatedUser');

const USER_ID = '11111111-1111-1111-1111-111111111111';
const HOUSEHOLD_ID = '22222222-2222-2222-2222-222222222222';

let query;

beforeEach(() => {
  jest.clearAllMocks();
  query = jest.fn();
  getPool.mockReturnValue({ query });
});

test('skips the database when nobody is signed in', async () => {
  const request = { session: {} };
  const next = jest.fn();

  await attachAuthenticatedUser(request, {}, next);

  expect(query).not.toHaveBeenCalled();
  expect(request.user).toBeUndefined();
  expect(next).toHaveBeenCalledWith();
});

test('handles requests without a session', async () => {
  const request = {};
  const next = jest.fn();

  await attachAuthenticatedUser(request, {}, next);

  expect(query).not.toHaveBeenCalled();
  expect(next).toHaveBeenCalledWith();
});

test('attaches the signed-in user and their household', async () => {
  const user = { id: USER_ID, householdId: HOUSEHOLD_ID };
  query.mockResolvedValue({ rows: [user] });
  const request = { session: { userId: USER_ID } };
  const next = jest.fn();

  await attachAuthenticatedUser(request, {}, next);

  expect(query).toHaveBeenCalledWith(expect.any(String), [USER_ID]);
  expect(request.user).toEqual(user);
  expect(next).toHaveBeenCalledWith();
});

test('leaves the request anonymous when the session user was deleted', async () => {
  query.mockResolvedValue({ rows: [] });
  const request = { session: { userId: USER_ID } };
  const next = jest.fn();

  await attachAuthenticatedUser(request, {}, next);

  expect(request.user).toBeUndefined();
  expect(next).toHaveBeenCalledWith();
});

test('passes database errors to the error handler', async () => {
  const failure = new Error('connection refused');
  query.mockRejectedValue(failure);
  const next = jest.fn();

  await attachAuthenticatedUser({ session: { userId: USER_ID } }, {}, next);

  expect(next).toHaveBeenCalledWith(failure);
});
