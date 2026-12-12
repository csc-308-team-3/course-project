import { beforeEach, expect, test, vi } from 'vitest';
import { request } from './api';

beforeEach(() => vi.stubGlobal('fetch', vi.fn()));

test('gives actionable feedback for a rejected fetch without automatically retrying', async () => {
  fetch.mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(request('/auth/login', { method: 'POST' })).rejects.toThrow(
    'Unable to reach ChoreMate. Check your connection, then try again.',
  );
  expect(fetch).toHaveBeenCalledTimes(1);
});

test.each([401, 500])(
  'preserves the server message for an HTTP %s response',
  async (status) => {
    fetch.mockResolvedValue(
      new Response(JSON.stringify({ message: 'Server-provided message' }), {
        status,
      }),
    );
    await expect(request('/auth/login')).rejects.toThrow(
      'Server-provided message',
    );
  },
);

test('preserves cancellation rather than presenting it as a network failure', async () => {
  const error = new DOMException('Request cancelled', 'AbortError');
  fetch.mockRejectedValue(error);
  await expect(request('/auth/session')).rejects.toBe(error);
});

test('keeps credentials, headers and request data when the request succeeds', async () => {
  fetch.mockResolvedValue(
    new Response(JSON.stringify({ user: { id: 'user-1' } })),
  );
  const body = JSON.stringify({
    email: 'avery@example.com',
    password: 'example-password',
  });
  expect(await request('/auth/login', { method: 'POST', body })).toEqual({
    user: { id: 'user-1' },
  });
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining('/auth/login'),
    expect.objectContaining({
      credentials: 'include',
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
});
