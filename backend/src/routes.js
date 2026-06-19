import { Router } from 'express';
import { formatUnits } from 'viem';

/** Entry fee: 0.10 USDC (6 decimals → 100 000 smallest units) */
const ENTRY_FEE = 100000n;

/** Life-refill fee: 0.05 USDC (6 decimals → 50 000 smallest units) */
const REFILL_FEE = 50000n;

/** USDC uses 6 decimals */
const USDC_DECIMALS = 6;

/**
 * Build and return the Express router for all Brain Rush API endpoints.
 *
 * @param {import('./paymentService.js').PaymentService} paymentService
 * @param {import('./sessionStore.js').SessionStore}     sessionStore
 */
export function createRoutes(paymentService, sessionStore) {
  const router = Router();

  // ──────────────────────────────────────
  // GET /free-play-status — check if player has used free play
  // ──────────────────────────────────────
  router.get('/free-play-status', (req, res) => {
    const { address } = req.query;
    if (!address) {
      return res.status(400).json({ error: 'Missing address query parameter' });
    }
    // Testing mode: always eligible for free play
    return res.json({ eligible: true });
  });

  // ──────────────────────────────────────
  // GET /pass-status — check if player has a 24h pass
  // ──────────────────────────────────────
  router.get('/pass-status', (req, res) => {
    const { address } = req.query;
    if (!address) {
      return res.status(400).json({ error: 'Missing address query parameter' });
    }
    const hasActivePass = sessionStore.hasActivePass(address);
    const expiry = sessionStore.getPassExpiry(address);
    return res.json({ hasActivePass, expiry });
  });

  // ──────────────────────────────────────
  // POST /buy-pass — purchase a 24h pass using ERC-3009
  // ──────────────────────────────────────
  router.post('/buy-pass', async (req, res) => {
    try {
      const { from, to, value, validAfter, validBefore, nonce, v, r, s } = req.body;

      if (!from || !to || value === undefined || !nonce || v === undefined || !r || !s) {
        return res.status(400).json({ error: 'Missing required EIP-3009 signature fields' });
      }

      if (sessionStore.isNonceUsed(nonce)) {
        return res.status(400).json({ error: 'Nonce already used' });
      }

      if (to.toLowerCase() !== process.env.TREASURY_ADDRESS.toLowerCase()) {
        return res.status(400).json({ error: 'Invalid recipient — must be treasury address' });
      }

      if (BigInt(value) !== ENTRY_FEE) {
        return res.status(400).json({ error: `Invalid entry fee — expected ${ENTRY_FEE.toString()}` });
      }

      const txHash = await paymentService.executeTransferWithAuth({
        from, to, value, validAfter, validBefore, nonce, v, r, s,
      });

      sessionStore.markNonceUsed(nonce);
      const expiry = sessionStore.grantPass(from);

      console.log(`🎫 24h Pass purchased: ${from}, tx ${txHash}`);
      return res.json({ success: true, txHash, expiry });
    } catch (err) {
      console.error('❌ /buy-pass error:', err.message);
      return res.status(500).json({ error: 'Pass purchase failed', details: err.message });
    }
  });

  // ──────────────────────────────────────
  // POST /pay — accept entry fee & start session
  // ──────────────────────────────────────
  router.post('/pay', async (req, res) => {
    try {
      const { from, to, value, validAfter, validBefore, nonce, v, r, s, difficulty, isFreePlay } = req.body;

      if (isFreePlay) {
        if (!from || !difficulty) {
          return res.status(400).json({ error: 'Missing from or difficulty' });
        }

        // Testing mode: always allow free play
        const session = sessionStore.createSession(from, difficulty, 'FREE_PLAY');
        console.log(`🎮 New FREE game: session ${session.id} for ${from}`);
        return res.json({ sessionId: session.id, txHash: 'FREE_PLAY' });
      }

      // Validate required fields
      if (!from || !to || value === undefined || !nonce || v === undefined || !r || !s || !difficulty) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      // Prevent nonce replay
      if (sessionStore.isNonceUsed(nonce)) {
        return res.status(400).json({ error: 'Nonce already used' });
      }

      // Must pay to our treasury
      if (to.toLowerCase() !== process.env.TREASURY_ADDRESS.toLowerCase()) {
        return res.status(400).json({ error: 'Invalid recipient — must be treasury address' });
      }

      // Must pay the exact entry fee
      if (BigInt(value) !== ENTRY_FEE) {
        return res.status(400).json({ error: `Invalid entry fee — expected ${ENTRY_FEE.toString()}` });
      }

      // Relay the signed transfer on-chain
      const txHash = await paymentService.executeTransferWithAuth({
        from, to, value, validAfter, validBefore, nonce, v, r, s,
      });

      // Record nonce so it can't be replayed
      sessionStore.markNonceUsed(nonce);

      // Create a game session
      const session = sessionStore.createSession(from, difficulty, txHash);

      console.log(`🎮 New game: session ${session.id}, tx ${txHash}`);

      return res.json({ sessionId: session.id, txHash });
    } catch (err) {
      console.error('❌ /pay error:', err.message);
      return res.status(500).json({ error: 'Payment failed', details: err.message });
    }
  });

  // ──────────────────────────────────────
  // POST /lives/refill — pay for extra lives
  // ──────────────────────────────────────
  router.post('/lives/refill', async (req, res) => {
    try {
      const { sessionId, from, to, value, validAfter, validBefore, nonce, v, r, s } = req.body;

      if (!sessionId) {
        return res.status(400).json({ error: 'Missing sessionId' });
      }

      const session = sessionStore.getSession(sessionId);
      if (!session) {
        return res.status(400).json({ error: 'Session not found' });
      }
      if (session.status !== 'active') {
        return res.status(400).json({ error: 'Session is not active' });
      }
      if (session.refilled) {
        return res.status(400).json({ error: 'Lives already refilled for this session' });
      }

      // Prevent nonce replay
      if (sessionStore.isNonceUsed(nonce)) {
        return res.status(400).json({ error: 'Nonce already used' });
      }

      // Must pay exact refill fee
      if (BigInt(value) !== REFILL_FEE) {
        return res.status(400).json({ error: `Invalid refill fee — expected ${REFILL_FEE.toString()}` });
      }

      const txHash = await paymentService.executeTransferWithAuth({
        from, to, value, validAfter, validBefore, nonce, v, r, s,
      });

      sessionStore.markNonceUsed(nonce);

      sessionStore.updateSession(sessionId, { lives: 3, refilled: true });

      console.log(`❤️ Lives refilled for session ${sessionId}, tx ${txHash}`);

      return res.json({ success: true, lives: 3, txHash });
    } catch (err) {
      console.error('❌ /lives/refill error:', err.message);
      return res.status(500).json({ error: 'Refill failed', details: err.message });
    }
  });

  // ──────────────────────────────────────
  // POST /game/end — finalise game & calculate prize
  // ──────────────────────────────────────
  router.post('/game/end', async (req, res) => {
    try {
      const { sessionId, score, answers } = req.body;

      if (!sessionId || score === undefined) {
        return res.status(400).json({ error: 'Missing sessionId or score' });
      }

      const session = sessionStore.getSession(sessionId);
      if (!session) {
        return res.status(400).json({ error: 'Session not found' });
      }
      if (session.status !== 'active') {
        return res.status(400).json({ error: 'Session is not active' });
      }
      // Enforce pass requirement for Level 4+ (index >= 3)
      const reachedLevel4 = answers && answers.some(a => a.level >= 3);
      if (reachedLevel4) {
        if (!sessionStore.hasActivePass(session.player)) {
          return res.status(403).json({ error: 'Player does not have an active 24-hour pass' });
        }
      }

      sessionStore.endSession(sessionId, score, answers || []);

      console.log(`🏁 Game ended: session ${sessionId}, score ${score}`);

      return res.json({
        verified: true,
        score,
      });
    } catch (err) {
      console.error('❌ /game/end error:', err.message);
      return res.status(500).json({ error: 'Failed to end game', details: err.message });
    }
  });

  // ──────────────────────────────────────
  // POST /prize/claim — disabled payout option
  // ──────────────────────────────────────
  router.post('/prize/claim', (_req, res) => {
    return res.status(403).json({ error: 'Payout option is disabled' });
  });

  // ──────────────────────────────────────
  // GET /health — liveness check
  // ──────────────────────────────────────
  router.get('/health', (_req, res) => {
    return res.json({
      status: 'ok',
      network: paymentService.network,
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
