const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export async function getBoardOfShame(householdId) {
  const response = await fetch(
    `${apiBaseUrl}/api/households/${householdId}/board-of-shame`,
    { credentials: 'include' },
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? 'Unable to load the board of shame.');
  }

  return data;
}
