const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function parseJsonResponse(response, fallbackMessage) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detailsMessage = Array.isArray(data?.details)
      ? data.details.map((d) => d.message).filter(Boolean).join('. ')
      : '';
    const message = detailsMessage || data?.message || data?.error || fallbackMessage;
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return data;
}

/**
 * Checks backend API health status.
 */
export async function fetchHealth() {
  const response = await fetch(`${API_BASE_URL}/health`, {
    headers: { Accept: 'application/json' },
  });
  return parseJsonResponse(response, `Health check failed with status ${response.status}`);
}

/**
 * Fetches all matches with their innings scorecards.
 */
export async function fetchMatches() {
  const response = await fetch(`${API_BASE_URL}/matches`, {
    headers: { Accept: 'application/json' },
  });
  return parseJsonResponse(response, `Failed to fetch matches (status ${response.status})`);
}

/**
 * Fetches balls for a match with sequenceNumber > since.
 */
export async function fetchMatchBalls(matchId, since = 0) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/balls?since=${since}`,
    {
      headers: { Accept: 'application/json' },
    }
  );
  return parseJsonResponse(response, `Failed to fetch balls (status ${response.status})`);
}

/**
 * Registers a new fan account.
 */
export async function signup({ name, email, password }) {
  const response = await fetch(`${API_BASE_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  return parseJsonResponse(response, 'Signup failed');
}

/**
 * Logs in an existing user.
 */
export async function login({ email, password }) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJsonResponse(response, 'Login failed');
}

/**
 * Submits an over-runs prediction for a match.
 */
export async function submitPrediction(matchId, { innings, over, bucket }, token) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/predictions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ innings, over, bucket }),
    }
  );
  return parseJsonResponse(response, 'Failed to submit prediction');
}

/**
 * Fetches the authenticated user's prediction history for a match.
 */
export async function fetchMyPredictions(matchId, token) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/predictions/me`,
    {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return parseJsonResponse(response, 'Failed to load predictions');
}

/**
 * Fetches the live match leaderboard.
 */
export async function fetchLeaderboard(matchId) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/leaderboard`,
    {
      headers: { Accept: 'application/json' },
    }
  );
  return parseJsonResponse(response, 'Failed to load leaderboard');
}

/**
 * Fetches recent chat messages for a match.
 */
export async function fetchChatHistory(matchId, limit = 50) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/chat?limit=${limit}`,
    {
      headers: { Accept: 'application/json' },
    }
  );
  return parseJsonResponse(response, 'Failed to load chat history');
}

/**
 * Posts a moderated fan chat message for a match.
 */
export async function postChatMessage(matchId, text, token) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/chat`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text }),
    }
  );
  return parseJsonResponse(response, 'Failed to send chat message');
}

/**
 * Asks a grounded AI question about the match.
 */
export async function askMatchQuestion(matchId, question) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/ask`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ question }),
    }
  );
  return parseJsonResponse(response, 'Failed to get AI answer');
}

/**
 * Admin-only: Triggers a simulated ball delivery on a match.
 */
export async function simulateMatchBall(matchId, payload, token) {
  const response = await fetch(
    `${API_BASE_URL}/matches/${encodeURIComponent(matchId)}/simulate`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload ?? {}),
    }
  );
  return parseJsonResponse(response, 'Failed to simulate delivery');
}

/**
 * Admin-only: Verifies server-side admin RBAC status.
 */
export async function fetchAdminStatus(token) {
  const response = await fetch(`${API_BASE_URL}/admin/status`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonResponse(response, 'Admin verification failed');
}
