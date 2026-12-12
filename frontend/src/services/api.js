const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      credentials: 'include',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  } catch (error) {
    // Browsers reject fetch with TypeError when no usable response is available,
    // including network and CORS failures. Do not infer which one occurred.
    if (error instanceof TypeError) {
      throw new Error(
        'Unable to reach ChoreMate. Check your connection, then try again.',
      );
    }
    throw error;
  }

  const data = response.status === 204 ? null : await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message ?? data?.error ?? 'Something went wrong. Please try again.',
    );
  }

  return data;
}
