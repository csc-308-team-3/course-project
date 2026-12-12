import { beforeEach, expect, test, vi } from 'vitest';
import {
  getProfileImage,
  uploadProfileImage,
  removeProfileImage,
} from './profileImages';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ imageUrl: null }),
    }),
  );
});

test('sends the image bytes and MIME type with session credentials', async () => {
  const file = new File(['image'], 'avatar.png', { type: 'image/png' });
  await uploadProfileImage(file);
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/profile/me/image'),
    expect.objectContaining({
      method: 'PUT',
      credentials: 'include',
      body: file,
      headers: { 'Content-Type': 'image/png' },
    }),
  );
});

test('loads the saved image and handles a successful empty removal response', async () => {
  expect(await getProfileImage()).toEqual({ imageUrl: null });
  fetch.mockResolvedValueOnce({ ok: true, status: 204 });
  expect(await removeProfileImage()).toBeNull();
});

test('surfaces actionable API failures', async () => {
  fetch.mockResolvedValueOnce({
    ok: false,
    status: 413,
    json: async () => ({ message: 'Image must be 2 MiB or smaller.' }),
  });
  await expect(
    uploadProfileImage(new File(['x'], 'image.png', { type: 'image/png' })),
  ).rejects.toThrow('2 MiB');
});
