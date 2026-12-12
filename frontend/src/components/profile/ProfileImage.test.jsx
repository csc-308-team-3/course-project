import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  getProfileImage,
  uploadProfileImage,
  removeProfileImage,
  MAX_IMAGE_BYTES,
} from '../../services/profileImages';
import ProfileImage from './ProfileImage';

vi.mock('../../services/profileImages', () => ({
  MAX_IMAGE_BYTES: 2 * 1024 * 1024,
  IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  getProfileImage: vi.fn(),
  uploadProfileImage: vi.fn(),
  removeProfileImage: vi.fn(),
}));

const original = 'data:image/webp;base64,b3JpZ2luYWw=';
const replacement = 'data:image/webp;base64,bmV3';
beforeEach(() => {
  vi.resetAllMocks();
  getProfileImage.mockResolvedValue({ imageUrl: null });
});

async function open() {
  const view = render(<ProfileImage name="Avery Jones" />);
  await waitFor(() =>
    expect(screen.getByLabelText(/Upload|Replace/)).toBeEnabled(),
  );
  return { ...view, user: userEvent.setup({ applyAccept: false }) };
}

test('uploads an image, restores it on remount and removes it to show initials', async () => {
  const { user, unmount } = await open();
  expect(screen.getByText('AJ')).toBeVisible();
  const file = new File(['image'], 'avatar.png', { type: 'image/png' });
  uploadProfileImage.mockResolvedValue({ imageUrl: replacement });
  await user.upload(screen.getByLabelText('Upload profile image'), file);
  expect(uploadProfileImage).toHaveBeenCalledWith(file);
  expect(await screen.findByRole('img')).toHaveAttribute('src', replacement);
  unmount();
  getProfileImage.mockResolvedValue({ imageUrl: replacement });
  await open();
  expect(screen.getByRole('img')).toHaveAttribute('src', replacement);
  removeProfileImage.mockResolvedValue(null);
  await user.click(
    screen.getByRole('button', { name: 'Remove profile image' }),
  );
  expect(await screen.findByText('AJ')).toBeVisible();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

test('keeps the saved image on replacement or removal failure and supports retry', async () => {
  getProfileImage.mockResolvedValue({ imageUrl: original });
  const { user } = await open();
  const file = new File(['image'], 'avatar.webp', { type: 'image/webp' });
  uploadProfileImage.mockRejectedValueOnce(new Error('Upload failed'));
  await user.upload(screen.getByLabelText('Replace profile image'), file);
  expect(await screen.findByRole('alert')).toHaveTextContent('Upload failed');
  expect(screen.getByRole('img')).toHaveAttribute('src', original);
  uploadProfileImage.mockResolvedValueOnce({ imageUrl: replacement });
  await user.upload(screen.getByLabelText('Replace profile image'), file);
  expect(screen.getByRole('img')).toHaveAttribute('src', replacement);
  removeProfileImage.mockRejectedValueOnce(new Error('Removal failed'));
  await user.click(
    screen.getByRole('button', { name: 'Remove profile image' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Removal failed');
  expect(screen.getByRole('img')).toHaveAttribute('src', replacement);
});

test('rejects unsupported and oversized files without sending a request', async () => {
  const { user } = await open();
  const input = screen.getByLabelText('Upload profile image');
  await user.upload(
    input,
    new File(['gif'], 'avatar.gif', { type: 'image/gif' }),
  );
  expect(screen.getByRole('alert')).toHaveTextContent('JPEG, PNG, or WebP');
  await user.upload(
    input,
    new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'large.png', {
      type: 'image/png',
    }),
  );
  expect(screen.getByRole('alert')).toHaveTextContent('2 MiB');
  expect(uploadProfileImage).not.toHaveBeenCalled();
});

test('disables changes while saving', async () => {
  const { user } = await open();
  let resolve;
  uploadProfileImage.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  await user.upload(
    screen.getByLabelText('Upload profile image'),
    new File(['image'], 'avatar.png', { type: 'image/png' }),
  );
  expect(screen.getByLabelText('Upload profile image')).toBeDisabled();
  resolve({ imageUrl: replacement });
  await waitFor(() =>
    expect(screen.getByLabelText('Replace profile image')).toBeEnabled(),
  );
});
