import { v4 as uuidv4 } from 'uuid';

const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * In-memory session store for Brain Rush game sessions.
 * Tracks active sessions, used nonces, and auto-cleans stale entries.
 */
export class SessionStore {
  constructor() {
    /** @type {Map<string, object>} */
    this.sessions = new Map();

    /** @type {Set<string>} */
    this.usedNonces = new Set();

    /** @type {Set<string>} */
    this.freePlaysUsed = new Set();

    /** @type {Map<string, number>} */
    this.passExpiries = new Map();

    // Periodically remove sessions older than 1 hour
    this._cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [id, session] of this.sessions) {
        if (now - session.startTime > SESSION_TTL_MS) {
          this.sessions.delete(id);
          console.log(`🧹 Cleaned up stale session ${id}`);
        }
      }
    }, CLEANUP_INTERVAL_MS);

    // Allow the process to exit even if the interval is running
    if (this._cleanupInterval.unref) {
      this._cleanupInterval.unref();
    }
  }

  /**
   * Create a new game session after a valid entry-fee payment.
   */
  createSession(player, difficulty, entryFeeTxHash) {
    const session = {
      id: uuidv4(),
      player,
      difficulty,
      startTime: Date.now(),
      lives: 3,
      score: 0,
      status: 'active',
      entryFeeTxHash,
      refilled: false,
      answers: [],
    };

    this.sessions.set(session.id, session);
    console.log(`🎮 Session created: ${session.id} for ${player} [${difficulty}]`);
    return session;
  }

  /**
   * Retrieve a session by ID (or null if not found).
   */
  getSession(id) {
    return this.sessions.get(id) || null;
  }

  /**
   * Merge partial updates into an existing session.
   */
  updateSession(id, updates) {
    const session = this.sessions.get(id);
    if (!session) return null;

    Object.assign(session, updates);
    this.sessions.set(id, session);
    return session;
  }

  /**
   * Check whether a given nonce has already been used.
   */
  isNonceUsed(nonce) {
    return this.usedNonces.has(nonce);
  }

  /**
   * Mark a nonce as used so it cannot be replayed.
   */
  markNonceUsed(nonce) {
    this.usedNonces.add(nonce);
  }

  /**
   * Check if a player has already used their free play.
   */
  hasUsedFreePlay(player) {
    return this.freePlaysUsed.has(player.toLowerCase());
  }

  /**
   * Mark a player's free play as used.
   */
  markFreePlayUsed(player) {
    this.freePlaysUsed.add(player.toLowerCase());
  }

  /**
   * End a session: record the final score and answers.
   */
  endSession(id, score, answers) {
    const session = this.sessions.get(id);
    if (!session) return null;

    session.status = 'completed';
    session.score = score;
    session.answers = answers;
    this.sessions.set(id, session);
    console.log(`🏁 Session ended: ${id} — score ${score}`);
    return session;
  }

  /**
   * Mark a session's prize as claimed.
   */
  markPrizeClaimed(id, txHash) {
    const session = this.sessions.get(id);
    if (!session) return null;

    session.status = 'claimed';
    session.payoutTxHash = txHash;
    this.sessions.set(id, session);
    console.log(`💸 Prize claimed for session ${id} — tx ${txHash}`);
    return session;
  }

  /**
   * Check if player has an active 24h pass.
   */
  hasActivePass(player) {
    if (!player) return false;
    const expiry = this.passExpiries.get(player.toLowerCase());
    return expiry && expiry > Date.now();
  }

  /**
   * Grant a 24h pass to a player.
   */
  grantPass(player) {
    if (!player) return 0;
    const expiry = Date.now() + 24 * 60 * 60 * 1000;
    this.passExpiries.set(player.toLowerCase(), expiry);
    return expiry;
  }

  /**
   * Get pass expiry timestamp.
   */
  getPassExpiry(player) {
    if (!player) return 0;
    return this.passExpiries.get(player.toLowerCase()) || 0;
  }
}
