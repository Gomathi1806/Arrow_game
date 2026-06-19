// ================================================
// Brain Rush — HomeScreen Component
// Landing page with wallet status, difficulty selector, play button
// ================================================

import { useState } from 'react';
import {
  DIFFICULTIES,
  ENTRY_FEE_DISPLAY,
  NETWORK,
} from '../utils/constants';

export function HomeScreen({ wallet, onPlay, isPayingEntry, paymentError, isFreePlayEligible }) {
  const [selectedDifficulty, setSelectedDifficulty] = useState('easy');

  const handlePlay = () => {
    onPlay(selectedDifficulty);
  };

  return (
    <div className="screen home-screen">
      {/* Logo */}
      <div className="logo-container">
        <span className="logo-icon">🧠</span>
        <h1 className="logo-title text-gradient">Brain Rush</h1>
        <p className="logo-subtitle">Match the arrows. Beat the clock. Earn USDC.</p>
      </div>

      {/* Wallet Status */}
      <div className="wallet-status glass-card" style={{ padding: '12px 16px' }}>
        <div className={`wallet-dot ${wallet.isConnected ? '' : 'disconnected'}`} />
        <div className="wallet-info">
          {wallet.isConnected ? (
            <>
              <div className="wallet-address">{wallet.addressDisplay}</div>
              <div className="wallet-balance">{wallet.balance} USDC</div>
            </>
          ) : wallet.isConnecting ? (
            <div className="wallet-address">Connecting<span className="loading-dots"></span></div>
          ) : (
            <div className="wallet-address" style={{ color: 'var(--text-muted)' }}>
              Wallet not detected
            </div>
          )}
        </div>
        {wallet.isMiniPay && (
          <span style={{ fontSize: '0.7rem', color: 'var(--neon-green)', fontWeight: 600 }}>
            MiniPay ✓
          </span>
        )}
      </div>

      {/* Difficulty Selector */}
      <div className="difficulty-section">
        <h3>Select Difficulty</h3>
        <div className="difficulty-grid">
          {Object.entries(DIFFICULTIES).map(([key, config]) => (
            <div
              key={key}
              className={`difficulty-card ${config.color} ${selectedDifficulty === key ? 'selected' : ''}`}
              onClick={() => setSelectedDifficulty(key)}
            >
              <div className="difficulty-name">
                {config.emoji} {config.name}
              </div>
              <div className="difficulty-time">
                {(config.timePerArrow / 1000).toFixed(1)}s / arrow
              </div>
              <div className="difficulty-xp">{config.baseXP} XP base</div>
            </div>
          ))}
        </div>
      </div>

      {/* Entry Fee Display */}
      <div className="entry-fee-card glass-card">
        <div className="fee-amount text-gradient">
          {isFreePlayEligible ? 'FREE' : `${ENTRY_FEE_DISPLAY} USDC`}
        </div>
        <div className="fee-label">
          {isFreePlayEligible ? 'First play is free!' : 'Entry fee per game'}
        </div>
      </div>

      {/* Play Button */}
      <div className="play-section">
        {wallet.isConnected && !wallet.isCorrectNetwork ? (
          <button
            className="btn btn-lg"
            onClick={() => wallet.switchChain && wallet.switchChain({ chainId: NETWORK.chainId })}
            style={{
              width: '100%',
              background: 'linear-gradient(135deg, var(--neon-orange), #ff7b00)',
              color: 'white',
              boxShadow: '0 0 15px rgba(255, 123, 0, 0.4)',
              border: 'none',
            }}
          >
            🔌 Switch to {NETWORK.name}
          </button>
        ) : (
          <button
            className="btn btn-primary btn-lg"
            onClick={handlePlay}
            disabled={!wallet.isConnected || isPayingEntry}
            style={{ width: '100%' }}
          >
            {isPayingEntry ? (
              <>
                <span className="spinner" />
                {isFreePlayEligible ? 'Starting Game...' : 'Signing Payment...'}
              </>
            ) : (
              <>
                {isFreePlayEligible ? '⚡ PLAY FREE GAME' : '⚡ PAY & PLAY'}
              </>
            )}
          </button>
        )}

        {paymentError && (
          <div
            style={{
              color: 'var(--error)',
              fontSize: '0.85rem',
              textAlign: 'center',
              padding: '8px',
            }}
          >
            {paymentError}
          </div>
        )}

        {!wallet.isConnected && (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center' }}>
            {wallet.isMiniPay
              ? 'Connecting to MiniPay wallet...'
              : 'Connect a wallet to play (MetaMask, MiniPay)'}
          </p>
        )}
      </div>
    </div>
  );
}
