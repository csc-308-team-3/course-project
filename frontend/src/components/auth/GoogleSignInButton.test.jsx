import { StrictMode } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

const scriptSelector = 'script[src="https://accounts.google.com/gsi/client"]';

async function loadButton(clientId) {
  vi.resetModules();
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', clientId);
  const { default: GoogleSignInButton } = await import('./GoogleSignInButton');
  return GoogleSignInButton;
}

afterEach(() => {
  cleanup();
  document.querySelector(scriptSelector)?.remove();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('shows the configuration message without loading the SDK', async () => {
  const GoogleSignInButton = await loadButton('');
  render(<GoogleSignInButton onCredential={vi.fn()} onLoadError={vi.fn()} />);

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Google sign-in is not configured.',
  );
  expect(document.querySelector(scriptSelector)).toBeNull();
});

test('loads one SDK script and renders one button per mounted login', async () => {
  const GoogleSignInButton = await loadButton('test-client-id');
  const onCredential = vi.fn();
  const onLoadError = vi.fn();
  const sdk = {
    initialize: vi.fn(),
    renderButton: vi.fn((host) => {
      const button = document.createElement('button');
      button.textContent = 'Sign in with Google';
      host.append(button);
    }),
  };

  const login = (
    <StrictMode>
      <GoogleSignInButton
        onCredential={onCredential}
        onLoadError={onLoadError}
      />
    </StrictMode>
  );

  const { unmount } = render(login);
  const scripts = document.querySelectorAll(scriptSelector);
  expect(scripts).toHaveLength(1);
  vi.stubGlobal('google', { accounts: { id: sdk } });
  await act(async () => scripts[0].dispatchEvent(new Event('load')));

  expect(
    screen.getByRole('button', { name: 'Sign in with Google' }),
  ).toBeInTheDocument();
  expect(sdk.renderButton).toHaveBeenCalledTimes(1);
  const firstCallback = sdk.initialize.mock.calls[0][0].callback;
  const response = { credential: 'test-credential' };
  firstCallback(response);
  expect(onCredential).toHaveBeenCalledWith(response);

  unmount();
  firstCallback(response);
  expect(onCredential).toHaveBeenCalledTimes(1);

  render(login);
  expect(
    await screen.findByRole('button', { name: 'Sign in with Google' }),
  ).toBeInTheDocument();
  expect(document.querySelectorAll(scriptSelector)).toHaveLength(1);
  expect(sdk.renderButton).toHaveBeenCalledTimes(2);
  expect(onLoadError).not.toHaveBeenCalled();
});

test('reports SDK load failures and can retry when login is revisited', async () => {
  const GoogleSignInButton = await loadButton('test-client-id');
  const onLoadError = vi.fn();
  const login = (
    <GoogleSignInButton onCredential={vi.fn()} onLoadError={onLoadError} />
  );

  const { unmount } = render(login);
  const failedScript = document.querySelector(scriptSelector);
  await act(async () => failedScript.dispatchEvent(new Event('error')));

  expect(onLoadError).toHaveBeenCalledWith(
    'Unable to load Google sign-in. Please try again.',
  );
  expect(document.querySelector(scriptSelector)).toBeNull();

  unmount();
  render(login);
  await waitFor(() =>
    expect(document.querySelectorAll(scriptSelector)).toHaveLength(1),
  );
  expect(document.querySelector(scriptSelector)).not.toBe(failedScript);
});
