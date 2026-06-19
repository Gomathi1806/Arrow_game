// ================================================
// Brain Rush — LivesRefillModal Component
// Mid-game modal to refill lives for 0.05 USDC
// ================================================

import { LIVES_REFILL_FEE_DISPLAY } from '../utils/constants';

export function LivesRefillModal({
  onRefill,
  onDecline,
  isPayingRefill,
  streak,
}) {
  return (
    <div className="modal-overlay">
      <div className="modal-content glass-card">
        <div className="modal-icon">💔</div>
        <h2 className="modal-title">Last Life!</h2>
        <p className="modal-description">
          {streak >= 3
            ? `Your ${streak}× streak is at risk! Don't lose it now.`
            : 'You\'re down to your last life. Refill to keep going!'}
        </p>

        <div
          className="glass-card"
          style={{
            padding: '12px',
            marginBottom: '16px',
            textAlign: 'center',
            border: '1px solid var(--neon-green)',
            background: 'rgba(34, 197, 94, 0.05)',
          }}
        >
          <div
            className="mono"
            style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--neon-green)' }}
          >
            +3 ❤️ Lives
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            for just {LIVES_REFILL_FEE_DISPLAY} USDC
          </div>
        </div>

        <div className="modal-actions">
          <button
            className="btn btn-success btn-lg"
            onClick={onRefill}
            disabled={isPayingRefill}
            style={{ width: '100%' }}
          >
            {isPayingRefill ? (
              <>
                <span className="spinner" />
                Signing...
              </>
            ) : (
              <>❤️ Refill Lives — {LIVES_REFILL_FEE_DISPLAY} USDC</>
            )}
          </button>

          <button
            className="btn btn-ghost btn-sm"
            onClick={onDecline}
            disabled={isPayingRefill}
            style={{ width: '100%' }}
          >
            Continue with 1 life
          </button>
        </div>
      </div>
    </div>
  );
}
