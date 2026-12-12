const {
  createAuthController,
} = require('../server/controllers/authController');

const USER = { id: 'user-1', email: 'sam@example.com', name: 'Sam' };

function createResponse() {
  const response = {
    body: undefined,
    statusCode: undefined,
    clearCookie: jest.fn(() => response),
    end: jest.fn(() => response),
    json: jest.fn((body) => {
      response.body = body;
      return response;
    }),
    status: jest.fn((statusCode) => {
      response.statusCode = statusCode;
      return response;
    }),
  };
  return response;
}

function createRequest({ body, session = {} } = {}) {
  return {
    body,
    session: {
      destroy: jest.fn((callback) => callback()),
      regenerate: (callback) => callback(),
      save: (callback) => callback(),
      ...session,
    },
  };
}

const failingSession = (method) => ({
  [method]: (callback) => callback(new Error(`${method} failed`)),
});

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('register validation and failures', () => {
  test.each([
    [undefined, 'Name must be between 1 and 100 characters.'],
    [
      { name: 'Sam', email: 'not-an-email', password: 'longenough' },
      'Enter a valid email address.',
    ],
    [
      { name: 'Sam', email: 'sam@example.com', password: 'short' },
      'Password must be at least 8 characters.',
    ],
  ])('rejects %j', async (body, message) => {
    const createUser = jest.fn();
    const response = createResponse();

    await createAuthController({ createUser }).register(
      createRequest({ body }),
      response,
    );

    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({ message });
    expect(createUser).not.toHaveBeenCalled();
  });

  const validBody = {
    name: 'Sam',
    email: 'sam@example.com',
    password: 'longenough',
  };

  test('returns 500 when the account cannot be created', async () => {
    const controller = createAuthController({
      createUser: jest.fn().mockRejectedValue(new Error('db down')),
    });
    const response = createResponse();

    await controller.register(createRequest({ body: validBody }), response);

    expect(response.statusCode).toBe(500);
    expect(response.body).toEqual({ message: 'Unable to create the account.' });
  });

  test('returns 500 when the session cannot be saved', async () => {
    const controller = createAuthController({
      createUser: jest.fn().mockResolvedValue(USER),
    });
    const response = createResponse();

    await controller.register(
      createRequest({ body: validBody, session: failingSession('save') }),
      response,
    );

    expect(response.statusCode).toBe(500);
  });
});

describe('login failures', () => {
  test('rejects a request without a body', async () => {
    const authenticateUser = jest.fn();
    const response = createResponse();

    await createAuthController({ authenticateUser }).login(
      createRequest(),
      response,
    );

    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({ message: 'Enter a valid email address.' });
    expect(authenticateUser).not.toHaveBeenCalled();
  });

  test('returns 500 when a new session cannot be started', async () => {
    const controller = createAuthController({
      authenticateUser: jest.fn().mockResolvedValue(USER),
    });
    const response = createResponse();

    await controller.login(
      createRequest({
        body: { email: 'sam@example.com', password: 'longenough' },
        session: failingSession('regenerate'),
      }),
      response,
    );

    expect(response.statusCode).toBe(500);
    expect(response.body).toEqual({ message: 'Unable to log in.' });
  });
});

describe('Google login failures', () => {
  test('requires a credential', async () => {
    const response = createResponse();

    await createAuthController().loginWithGoogle(createRequest(), response);

    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({
      message: 'Google sign-in credential is required.',
    });
  });

  test('returns 401 when Google rejects the credential', async () => {
    const controller = createAuthController({
      authenticateGoogleUser: jest
        .fn()
        .mockRejectedValue(new Error('Invalid token')),
    });
    const response = createResponse();

    await controller.loginWithGoogle(
      createRequest({ body: { credential: 'bad-token' } }),
      response,
    );

    expect(response.statusCode).toBe(401);
    expect(response.body).toEqual({
      message: 'Unable to sign in with Google.',
    });
  });
});

test('logout returns 500 when the session cannot be destroyed', () => {
  const response = createResponse();

  createAuthController().logout(
    createRequest({ session: failingSession('destroy') }),
    response,
  );

  expect(response.statusCode).toBe(500);
  expect(response.body).toEqual({ message: 'Unable to log out.' });
  expect(response.clearCookie).not.toHaveBeenCalled();
});

describe('getSession for a signed-in session', () => {
  test('returns the signed-in user', async () => {
    const getUserById = jest.fn().mockResolvedValue(USER);
    const response = createResponse();

    await createAuthController({ getUserById }).getSession(
      createRequest({ session: { userId: USER.id } }),
      response,
    );

    expect(getUserById).toHaveBeenCalledWith(USER.id);
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({ authenticated: true, user: USER });
  });

  test('ends the session when its user no longer exists', async () => {
    const request = createRequest({ session: { userId: USER.id } });
    const response = createResponse();

    await createAuthController({
      getUserById: jest.fn().mockResolvedValue(null),
    }).getSession(request, response);

    expect(request.session.destroy).toHaveBeenCalled();
    expect(response.body).toEqual({ authenticated: false, user: null });
  });

  test('returns 500 when the lookup fails', async () => {
    const response = createResponse();

    await createAuthController({
      getUserById: jest.fn().mockRejectedValue(new Error('db down')),
    }).getSession(createRequest({ session: { userId: USER.id } }), response);

    expect(response.statusCode).toBe(500);
    expect(response.body).toEqual({ message: 'Unable to check the session.' });
  });
});
