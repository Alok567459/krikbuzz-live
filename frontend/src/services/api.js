const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

/**
 * Checks backend API health status.
 * @returns {Promise<{ status: string }>}
 */
export async function fetchHealth() {
  const response = await fetch(`${API_BASE_URL}/health`, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return response.json();
}

/**
 * Fetches all matches with their innings scorecards.
 * @returns {Promise<{ matches: Array<object> }>}
 */
export async function fetchMatches() {
  const response = await fetch(`${API_BASE_URL}/matches`, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch matches (status ${response.status})`);
  }

  return response.json();
}

/**
 * Fetches balls for a match with sequenceNumber > since.
 * @param {string} matchId
 * @param {number} since
 * @returns {Promise<{ balls: Array<object> }>}
 */
export async function fetchMatchBalls(matchId, since = 0) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/balls?since=${since}`,
    {
      headers: { Accept: 'application/json' },
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch balls (status ${response.status})`);
  }

  return response.json();
}
