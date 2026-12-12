import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import LoginPage from './LoginPage';

const { setUser } = vi.hoisted(() => ({ setUser: vi.fn() }));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ setUser }) }));
vi.mock('../components/auth/GoogleSignInButton', () => ({
  default: ({ onCredential }) => (
    <button
      type="button"
      onClick={() => onCredential({ credential: 'test-google-token' })}
    >
      Continue with Google
    </button>
  ),
}));

const member = { id: 'user-1', householdId: 'house-1' };
beforeEach(() => {
  setUser.mockReset();
  vi.stubGlobal('fetch', vi.fn());
});

function openLogin() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/household" element={<h1>Household dashboard</h1>} />
        <Route path="/no-household" element={<h1>Join a household</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

function success() {
  return new Response(JSON.stringify({ user: member }), { status: 200 });
}

async function fillCredentials(user) {
  await user.type(screen.getByLabelText('Email'), 'avery@example.com');
  await user.type(screen.getByLabelText('Password'), 'example-password');
}

test('a rejected password login keeps input and succeeds on a manual retry', async () => {
  fetch
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(success());
  const user = openLogin();
  await fillCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Log In' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to reach ChoreMate. Check your connection, then try again.',
  );
  expect(screen.getByLabelText('Email')).toHaveValue('avery@example.com');
  expect(screen.getByLabelText('Password')).toHaveValue('example-password');
  expect(setUser).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Log In' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Log In' }));
  expect(
    await screen.findByRole('heading', { name: 'Household dashboard' }),
  ).toBeVisible();
  expect(setUser).toHaveBeenCalledWith(member);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][1].body).toBe(fetch.mock.calls[1][1].body);
});

test('invalid credentials keep the normal server error', async () => {
  fetch.mockResolvedValueOnce(
    new Response(JSON.stringify({ message: 'Invalid email or password.' }), {
      status: 401,
    }),
  );
  const user = openLogin();
  await fillCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Log In' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Invalid email or password.',
  );
  expect(setUser).not.toHaveBeenCalled();
});

test('a rejected Google request permits a successful manual retry', async () => {
  fetch
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(success());
  const user = openLogin();
  await user.click(
    screen.getByRole('button', { name: 'Continue with Google' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to reach ChoreMate',
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  await user.click(
    screen.getByRole('button', { name: 'Continue with Google' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Household dashboard' }),
  ).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith(
    expect.stringContaining('/auth/google'),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ credential: 'test-google-token' }),
    }),
  );
});

test('password submission stays disabled until the in-flight request finishes', async () => {
  let reject;
  fetch.mockReturnValueOnce(
    new Promise((_resolve, fail) => {
      reject = fail;
    }),
  );
  const user = openLogin();
  await fillCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Log In' }));
  expect(screen.getByRole('button', { name: 'Logging in…' })).toBeDisabled();
  reject(new TypeError('Failed to fetch'));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Log In' })).toBeEnabled(),
  );
});
