import { Router } from 'express';
import { formatUnits } from 'viem';



/**
 * Build and return the Express router for all Brain Rush API endpoints.
 *
 * @param {import('./paymentService.js').PaymentService} paymentService
 * @param {import('./sessionStore.js').SessionStore}     sessionStore
 */
export function createRoutes(paymentService, sessionStore) {
  const router = Router();

  const isCelo = paymentService.network === 'sepolia' || paymentService.network === 'mainnet';
  const entryFee = isCelo ? 100000000000000000n : 100000n; // 0.10 cUSD (18 decimals) or 0.10 USDC (6 decimals)
  const refillFee = isCelo ? 50000000000000000n : 50000n; // 0.05 cUSD (18 decimals) or 0.05 USDC (6 decimals)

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
  // POST /buy-pass — purchase a 24h pass using direct transfer
  // ──────────────────────────────────────
  router.post('/buy-pass', async (req, res) => {
    try {
      const { address, txHash } = req.body;

      if (!address || !txHash) {
        return res.status(400).json({ error: 'Missing address or txHash' });
      }

      if (sessionStore.isNonceUsed(txHash)) {
        return res.status(400).json({ error: 'Transaction hash already used' });
      }

      await paymentService.verifyTransferTx(txHash, address, entryFee);

      sessionStore.markNonceUsed(txHash);
      const expiry = sessionStore.grantPass(address);

      console.log(`🎫 24h Pass purchased: ${address}, tx ${txHash}`);
      return res.json({ success: true, txHash, expiry });
    } catch (err) {
      console.error('❌ /buy-pass error:', err.message);
      return res.status(500).json({ error: 'Pass purchase failed', details: err.message });
    }
  });

  // ──────────────────────────────────────
  // POST /pay — accept entry pass validation & start session
  // ──────────────────────────────────────
  router.post('/pay', async (req, res) => {
    try {
      const { from, difficulty, isFreePlay, txHash } = req.body;

      if (!from || !difficulty) {
        return res.status(400).json({ error: 'Missing from or difficulty' });
      }

      if (isFreePlay) {
        const session = sessionStore.createSession(from, difficulty, 'FREE_PLAY');
        console.log(`🎮 New FREE game: session ${session.id} for ${from}`);
        return res.json({ sessionId: session.id, txHash: 'FREE_PLAY' });
      }

      if (!sessionStore.hasActivePass(from)) {
        return res.status(403).json({ error: 'Active 24h pass required' });
      }

      const session = sessionStore.createSession(from, difficulty, txHash || 'PASS_ACTIVE');
      console.log(`🎮 New game (Pass): session ${session.id} for ${from}`);
      return res.json({ sessionId: session.id, txHash: txHash || 'PASS_ACTIVE' });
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
      const { sessionId, txHash } = req.body;

      if (!sessionId || !txHash) {
        return res.status(400).json({ error: 'Missing sessionId or txHash' });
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

      if (sessionStore.isNonceUsed(txHash)) {
        return res.status(400).json({ error: 'Transaction hash already used' });
      }

      await paymentService.verifyTransferTx(txHash, session.player, refillFee);

      sessionStore.markNonceUsed(txHash);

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
