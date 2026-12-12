import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import App from './App';

vi.mock('./components/auth/GoogleSignInButton', () => ({
  default: function GoogleSignInButton({ onCredential, onLoadError }) {
    return (
      <>
        <button onClick={() => onCredential({ credential: 'google-token' })}>
          Continue with Google
        </button>
        <button onClick={() => onLoadError('Google sign-in unavailable')}>
          Report Google load error
        </button>
      </>
    );
  },
}));

vi.mock('./pages/HouseholdPage', () => ({
  default: () => <h1>Household dashboard</h1>,
}));

vi.mock('./pages/CalendarPage', () => ({
  default: () => <h1>Household calendar</h1>,
}));

const member = { id: 'avery', name: 'Avery', householdId: 'house-1' };
const newcomer = { ...member, householdId: null };
const household = { id: 'house-1', name: 'House A', members: ['avery'] };

function startApp(path, routes) {
  window.history.replaceState(null, '', path);
  const responses = Object.fromEntries(
    Object.entries(routes).map(([route, entries]) => [route, [...entries]]),
  );
  const fetch = vi.fn(async (url, options) => {
    const key = `${options.method ?? 'GET'} ${new URL(url).pathname}`;
    const next = responses[key]?.shift();
    if (!next) throw new Error(`Unexpected request: ${key}`);
    const [status, data] = next;
    return new Response(data === undefined ? null : JSON.stringify(data), {
      status,
    });
  });
  vi.stubGlobal('fetch', fetch);
  render(<App />);
  return { user: userEvent.setup(), fetch };
}

afterEach(() => vi.unstubAllGlobals());

test('redirects a failed session to login, then handles a sign-in retry', async () => {
  const { user, fetch } = startApp('/profile', {
    'GET /auth/session': [[401, { message: 'Session ended' }]],
    'POST /auth/login': [
      [401, { message: 'Incorrect password' }],
      [200, { user: member }],
    ],
    'GET /api/households/me': [[200, { household }]],
  });

  const login = await screen.findByRole('button', { name: 'Log In' });
  await user.type(screen.getByLabelText('Email'), 'avery@example.com');
  await user.type(screen.getByLabelText('Password'), 'bad-password');
  await user.click(login);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Incorrect password',
  );

  await user.clear(screen.getByLabelText('Password'));
  await user.type(screen.getByLabelText('Password'), 'good-password');
  await user.click(login);
  expect(await screen.findByText('Household dashboard')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/auth\/login$/),
    expect.objectContaining({
      body: JSON.stringify({
        email: 'avery@example.com',
        password: 'good-password',
      }),
    }),
  );
});

test('registers a new user and creates a household after validation and server errors', async () => {
  const { user, fetch } = startApp('/', {
    'GET /auth/session': [[200, { user: null }]],
    'POST /auth/register': [
      [409, { error: 'Email already registered' }],
      [201, { user: newcomer }],
    ],
    'GET /api/households/me': [[200, { household: null }]],
    'POST /api/households': [
      [400, {}],
      [201, { household }],
    ],
  });
  await user.click(screen.getByRole('button', { name: 'Create an account' }));
  const submit = screen.getByRole('button', { name: 'Create Account' });
  await user.type(screen.getByLabelText('Name'), 'Avery');
  await user.type(screen.getByLabelText('Email'), 'avery@example.com');
  await user.type(
    screen.getByLabelText('Password', { exact: true }),
    'password123',
  );
  const confirm = screen.getByLabelText('Confirm Password');
  await user.type(confirm, 'password321');
  await user.click(submit);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Passwords do not match.',
  );
  expect(fetch).not.toHaveBeenCalledWith(
    expect.stringMatching(/\/auth\/register$/),
    expect.anything(),
  );

  await user.clear(confirm);
  await user.type(confirm, 'password123');
  await user.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Email already registered',
  );
  await user.click(submit);

  const create = await screen.findByRole('button', {
    name: 'Create household',
  });
  await user.click(create);
  expect(screen.getByText('Enter a household name.')).toBeVisible();
  await user.type(screen.getByLabelText('Household name'), 'House A');
  await user.click(create);
  expect(await screen.findByText('Unable to update household.')).toBeVisible();
  await user.click(create);
  expect(await screen.findByText('Household dashboard')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/households$/),
    expect.objectContaining({ body: JSON.stringify({ name: 'House A' }) }),
  );
});

test('blocks the calendar without membership and supports joining by invite', async () => {
  const { user, fetch } = startApp('/calendar', {
    'GET /auth/session': [[200, { user: newcomer }]],
    'GET /api/households/me': [[500, { error: 'Cannot load household' }]],
    'POST /api/households/join': [
      [404, { error: 'Invalid invite code' }],
      [200, { household }],
    ],
  });
  const join = await screen.findByRole('button', { name: 'Join household' });
  await user.click(join);
  expect(
    screen.getByText('Enter an invite code to join a household.'),
  ).toBeVisible();
  const invite = screen.getByLabelText('Household invite code');
  await user.type(invite, 'WRONG');
  await user.click(join);
  expect(await screen.findByText('Invalid invite code')).toBeVisible();
  await user.clear(invite);
  await user.type(invite, 'A1B2C3');
  await user.click(join);
  expect(await screen.findByText('Household dashboard')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/households\/join$/),
    expect.objectContaining({ body: JSON.stringify({ inviteCode: 'A1B2C3' }) }),
  );
});

test('shows Google sign-in errors and retries to the appropriate landing page', async () => {
  const { user, fetch } = startApp('/', {
    'GET /auth/session': [[200, { user: null }]],
    'POST /auth/google': [
      [401, { error: 'Google credential expired' }],
      [200, { user: newcomer }],
    ],
    'GET /api/households/me': [[200, { household: null }]],
    'POST /auth/logout': [[204]],
  });
  await user.click(
    screen.getByRole('button', { name: 'Report Google load error' }),
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Google sign-in unavailable',
  );
  const google = screen.getByRole('button', { name: 'Continue with Google' });
  await user.click(google);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Google credential expired',
  );
  await user.click(google);
  expect(
    await screen.findByRole('heading', { name: 'No household yet' }),
  ).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/auth\/google$/),
    expect.objectContaining({
      body: JSON.stringify({ credential: 'google-token' }),
    }),
  );

  await user.click(screen.getByRole('button', { name: 'Log out' }));
  expect(await screen.findByRole('button', { name: 'Log In' })).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/auth\/logout$/),
    expect.objectContaining({ method: 'POST' }),
  );
});

test('opens the calendar for an authenticated household member', async () => {
  startApp('/calendar', {
    'GET /auth/session': [[200, { user: member }]],
    'GET /api/households/me': [[200, { household }]],
  });
  expect(await screen.findByText('Household calendar')).toBeVisible();
});
