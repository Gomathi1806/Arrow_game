// ================================================
// Brain Rush — PassPurchaseModal Component
// Modal to purchase 24h pass to play level 4+
// ================================================

import { ENTRY_FEE_DISPLAY } from '../utils/constants';

export function PassPurchaseModal({
  onPurchase,
  onDecline,
  isBuyingPass,
}) {
  return (
    <div className="modal-overlay">
      <div className="modal-content glass-card">
        <div className="modal-icon">🎫</div>
        <h2 className="modal-title">Unlock Levels 4–10!</h2>
        <p className="modal-description">
          The first 3 levels are free! To continue playing and earn rewards, purchase a 24-hour pass.
        </p>

        <div
          className="glass-card"
          style={{
            padding: '12px',
            marginBottom: '16px',
            textAlign: 'center',
            border: '1px solid var(--neon-cyan)',
            background: 'rgba(6, 182, 212, 0.05)',
          }}
        >
          <div
            className="mono"
            style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--neon-cyan)' }}
          >
            ⚡ 24-Hour Pass
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Unlimited play of all levels for {ENTRY_FEE_DISPLAY} USDC / cUSD
          </div>
        </div>

        <div className="modal-actions">
          <button
            className="btn btn-primary btn-lg"
            onClick={onPurchase}
            disabled={isBuyingPass}
            style={{ width: '100%' }}
          >
            {isBuyingPass ? (
              <>
                <span className="spinner" />
                Purchasing...
              </>
            ) : (
              <>🎫 Buy Pass — {ENTRY_FEE_DISPLAY} USDC</>
            )}
          </button>

          <button
            className="btn btn-ghost btn-sm"
            onClick={onDecline}
            disabled={isBuyingPass}
            style={{ width: '100%' }}
          >
            Cancel and Exit Game
          </button>
        </div>
      </div>
    </div>
  );
}
