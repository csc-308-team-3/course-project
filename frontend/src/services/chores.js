import { request } from './api';

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export function getWeekStart(dateString) {
  const date = new Date(`${dateString}T00:00:00Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateString
  ) {
    throw new Error('Enter a valid date.');
  }

  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);

  return date.toISOString().slice(0, 10);
}

export function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export async function createChore(householdId, chore) {
  const response = await fetch(
    `${apiBaseUrl}/api/households/${householdId}/chores`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chore),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    const details = Array.isArray(data.details) ? data.details.join(' ') : '';

    throw new Error(
      [data.error || 'Unable to create chore.', details]
        .filter(Boolean)
        .join(' '),
    );
  }

  return data;
}

export async function getChoreInstanceDetails(householdId, instanceId) {
  const response = await fetch(
    `${apiBaseUrl}/api/households/${householdId}/chore-instances/${instanceId}`,
    {
      credentials: 'include',
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Unable to load chore details.');
  }

  return data.chore;
}

export function setChoreInstanceCompletion(householdId, instanceId, completed) {
  return request(
    `/api/households/${householdId}/chore-instances/${instanceId}/completion`,
    {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    },
  );
}

export async function generateChoreRotations(householdId, startDate, endDate) {
  const response = await fetch(
    `${apiBaseUrl}/api/households/${householdId}/chore-rotations/generate`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ startDate, endDate }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Unable to generate chore rotations.');
  }

  return data;
}
