import { request } from './api';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function getProfileImage() {
  return request('/api/profile/me/image');
}

export function uploadProfileImage(file) {
  return request('/api/profile/me/image', {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
}

export function removeProfileImage() {
  return request('/api/profile/me/image', { method: 'DELETE' });
}
