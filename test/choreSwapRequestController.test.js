jest.mock('../server/services/choreSwapRequestService', () => {
  const actual = jest.requireActual(
    '../server/services/choreSwapRequestService',
  );

  return {
    ...actual,
    cancelChoreSwapRequest: jest.fn(),
    createChoreSwapRequest: jest.fn(),
    getIncomingChoreSwapRequests: jest.fn(),
    getOutgoingChoreSwapRequests: jest.fn(),
    respondToChoreSwapRequest: jest.fn(),
  };
});

const service = require('../server/services/choreSwapRequestService');
const controller = require('../server/controllers/choreSwapRequestController');

const USER = '11111111-1111-1111-1111-111111111111';
const HOUSE = '22222222-2222-2222-2222-222222222222';
const INSTANCE = '33333333-3333-3333-3333-333333333333';
const RECIPIENT = '44444444-4444-4444-4444-444444444444';
const REQUEST = '55555555-5555-5555-5555-555555555555';

function request({ params = {}, body } = {}) {
  return {
    user: { id: USER },
    params: { householdId: HOUSE, ...params },
    body,
  };
}

function response() {
  const result = {};
  result.status = jest.fn().mockReturnValue(result);
  result.json = jest.fn().mockReturnValue(result);
  return result;
}

const serviceError = (status, message) =>
  new service.ChoreSwapRequestServiceError(status, message);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  console.error.mockRestore();
});

describe('createChoreSwapRequest', () => {
  const valid = () =>
    request({
      params: { instanceId: INSTANCE },
      body: { recipientId: RECIPIENT },
    });

  test('returns 201 with the new request', async () => {
    const created = { id: REQUEST, status: 'pending' };
    service.createChoreSwapRequest.mockResolvedValue(created);
    const res = response();

    await controller.createChoreSwapRequest(valid(), res);

    expect(service.createChoreSwapRequest).toHaveBeenCalledWith(
      USER,
      HOUSE,
      INSTANCE,
      RECIPIENT,
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ choreSwapRequest: created });
  });

  test('lists every invalid id and does not call the service', async () => {
    const res = response();

    await controller.createChoreSwapRequest(
      request({ params: { householdId: 'bad', instanceId: 'bad' } }),
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Invalid chore swap request.',
      details: [
        'householdId must be a valid UUID.',
        'instanceId must be a valid UUID.',
        'recipientId must be a valid UUID.',
      ],
    });
    expect(service.createChoreSwapRequest).not.toHaveBeenCalled();
  });

  test('passes service errors through with their status', async () => {
    service.createChoreSwapRequest.mockRejectedValue(
      serviceError(409, 'Completed chores cannot be swapped.'),
    );
    const res = response();

    await controller.createChoreSwapRequest(valid(), res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Completed chores cannot be swapped.',
    });
  });

  test('hides unexpected errors behind a 500', async () => {
    service.createChoreSwapRequest.mockRejectedValue(new Error('db down'));
    const res = response();

    await controller.createChoreSwapRequest(valid(), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Unable to process chore swap request.',
    });
  });
});

describe.each([
  ['getIncomingChoreSwapRequests'],
  ['getOutgoingChoreSwapRequests'],
])('%s', (name) => {
  test('returns the requests for the household', async () => {
    const requests = [{ id: REQUEST }];
    service[name].mockResolvedValue(requests);
    const res = response();

    await controller[name](request(), res);

    expect(service[name]).toHaveBeenCalledWith(USER, HOUSE);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ choreSwapRequests: requests });
  });

  test('rejects an invalid household id', async () => {
    const res = response();

    await controller[name](request({ params: { householdId: 'nope' } }), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'householdId must be a valid UUID.',
    });
    expect(service[name]).not.toHaveBeenCalled();
  });

  test('passes service errors through', async () => {
    service[name].mockRejectedValue(
      serviceError(403, 'You are not a member of this household.'),
    );
    const res = response();

    await controller[name](request(), res);

    expect(res.status).toHaveBeenCalledWith(403);
  });
});

describe('respondToChoreSwapRequest', () => {
  const respond = (action, params = {}) =>
    request({ params: { requestId: REQUEST, ...params }, body: { action } });

  test.each(['accept', 'decline'])(
    'accepts the "%s" action',
    async (action) => {
      const updated = { id: REQUEST, status: `${action}ed` };
      service.respondToChoreSwapRequest.mockResolvedValue(updated);
      const res = response();

      await controller.respondToChoreSwapRequest(respond(action), res);

      expect(service.respondToChoreSwapRequest).toHaveBeenCalledWith(
        USER,
        HOUSE,
        REQUEST,
        action,
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ choreSwapRequest: updated });
    },
  );

  test.each([
    ['an unknown action', respond('maybe')],
    ['a missing body', request({ params: { requestId: REQUEST } })],
    ['a bad request id', respond('accept', { requestId: 'nope' })],
    ['a bad household id', respond('accept', { householdId: 'nope' })],
  ])('rejects %s', async (_label, req) => {
    const res = response();

    await controller.respondToChoreSwapRequest(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Invalid chore swap response.',
    });
    expect(service.respondToChoreSwapRequest).not.toHaveBeenCalled();
  });

  test('passes service errors through', async () => {
    service.respondToChoreSwapRequest.mockRejectedValue(
      serviceError(409, 'This chore swap request is no longer valid.'),
    );
    const res = response();

    await controller.respondToChoreSwapRequest(respond('accept'), res);

    expect(res.status).toHaveBeenCalledWith(409);
  });
});

describe('cancelChoreSwapRequest', () => {
  test('returns the cancelled request', async () => {
    const cancelled = { id: REQUEST, status: 'cancelled' };
    service.cancelChoreSwapRequest.mockResolvedValue(cancelled);
    const res = response();

    await controller.cancelChoreSwapRequest(
      request({ params: { requestId: REQUEST } }),
      res,
    );

    expect(service.cancelChoreSwapRequest).toHaveBeenCalledWith(
      USER,
      HOUSE,
      REQUEST,
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ choreSwapRequest: cancelled });
  });

  test.each([
    ['request id', { requestId: 'nope' }],
    ['household id', { householdId: 'nope', requestId: REQUEST }],
  ])('rejects a bad %s', async (_label, params) => {
    const res = response();

    await controller.cancelChoreSwapRequest(request({ params }), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.cancelChoreSwapRequest).not.toHaveBeenCalled();
  });

  test('hides unexpected errors behind a 500', async () => {
    service.cancelChoreSwapRequest.mockRejectedValue(new Error('db down'));
    const res = response();

    await controller.cancelChoreSwapRequest(
      request({ params: { requestId: REQUEST } }),
      res,
    );

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
