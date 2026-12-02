import { request } from './api';

export function getNotificationPreferences() {
  return request('/api/notifications/preferences');
}

export function updateNotificationPreferences(preferences) {
  return request('/api/notifications/preferences', {
    method: 'PUT',
    body: JSON.stringify(preferences),
  });
}
