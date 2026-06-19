// ================================================
// Brain Rush — API Client
// ================================================

import { API_BASE_URL } from './constants';

/**
 * Make an API request to the backend
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `API error: ${response.status}`);
  }

  return data;
}

/**
 * Check if a player is eligible for a free game session
 * @param {string} address - Player wallet address
 * @returns {{ eligible: boolean }}
 */
export async function checkFreePlayEligible(address) {
  return apiRequest(`/api/free-play-status?address=${address}`, {
    method: 'GET',
  });
}

/**
 * Pay entry fee and start a new game session
 * @param {Object} signatureData - ERC-3009 signature parameters or { from, difficulty, isFreePlay: true }
 * @returns {{ sessionId: string, txHash: string }}
 */
export async function payEntryFee(signatureData) {
  return apiRequest('/api/pay', {
    body: signatureData,
  });
}

/**
 * Refill lives mid-game
 * @param {string} sessionId - Active game session ID
 * @param {Object} signatureData - ERC-3009 signature parameters
 * @returns {{ success: boolean, lives: number, txHash: string }}
 */
export async function refillLives(sessionId, signatureData) {
  return apiRequest('/api/lives/refill', {
    body: { sessionId, ...signatureData },
  });
}

/**
 * End the game and get score verification
 * @param {string} sessionId - Active game session ID
 * @param {number} score - Final score
 * @param {Array} answers - Array of { direction, correct, timestamp }
 * @returns {{ verified: boolean, score: number, prize: string, prizeRaw: string }}
 */
export async function endGame(sessionId, score, answers) {
  return apiRequest('/api/game/end', {
    body: { sessionId, score, answers },
  });
}

/**
 * Claim prize payout
 * @param {string} sessionId - Completed game session ID
 * @returns {{ success: boolean, txHash: string, amount: string }}
 */
export async function claimPrize(sessionId) {
  return apiRequest('/api/prize/claim', {
    body: { sessionId },
  });
}

/**
 * Health check
 * @returns {{ status: string, network: string, timestamp: string }}
 */
export async function healthCheck() {
  return apiRequest('/api/health', { method: 'GET' });
}

/**
 * Check if player has an active 24-hour pass
 * @param {string} address - Player wallet address
 * @returns {{ hasActivePass: boolean, expiry: number }}
 */
export async function getPassStatus(address) {
  return apiRequest(`/api/pass-status?address=${address}`, {
    method: 'GET',
  });
}

/**
 * Buy a 24-hour pass using ERC-3009
 * @param {Object} signatureData - ERC-3009 signature parameters
 * @returns {{ success: boolean, txHash: string, expiry: number }}
 */
export async function buyPass(signatureData) {
  return apiRequest('/api/buy-pass', {
    body: signatureData,
  });
}
