// ================================================
// Brain Rush — ResultScreen Component
// Game over: score reveal, prize, claim button
// ================================================

import { useState, useEffect } from 'react';

export function ResultScreen({
  score,
  correctCount,
  arrowCount,
  bestStreak,
  difficulty,
  onPlayAgain,
}) {
  const [displayScore, setDisplayScore] = useState(0);

  // Animated score count-up
  useEffect(() => {
    if (score <= 0) return;

    const duration = 1500; // ms
    const steps = 30;
    const increment = score / steps;
    let current = 0;
    let step = 0;

    const interval = setInterval(() => {
      step++;
      current = Math.min(Math.round(increment * step), score);
      setDisplayScore(current);

      if (step >= steps) {
        clearInterval(interval);
        setDisplayScore(score);
      }
    }, duration / steps);

    return () => clearInterval(interval);
  }, [score]);

  const accuracy = arrowCount > 0 ? Math.round((correctCount / arrowCount) * 100) : 0;

  // Result emoji based on score
  const getResultEmoji = () => {
    if (score >= 500) return '🏆';
    if (score >= 300) return '🌟';
    if (score >= 150) return '⚡';
    if (score >= 50) return '👍';
    return '💪';
  };

  const getResultTitle = () => {
    if (score >= 500) return 'LEGENDARY!';
    if (score >= 300) return 'Amazing!';
    if (score >= 150) return 'Great Run!';
    if (score >= 50) return 'Nice Try!';
    return 'Keep Practicing!';
  };

  return (
    <div className="screen result-screen">
      {/* Result Icon */}
      <div className="result-icon">{getResultEmoji()}</div>

      {/* Title */}
      <h1 className="result-title text-gradient">{getResultTitle()}</h1>

      {/* Score */}
      <div style={{ textAlign: 'center' }}>
        <div
          className="mono"
          style={{
            fontSize: '3.5rem',
            fontWeight: 800,
            color: 'var(--neon-cyan)',
            lineHeight: 1,
          }}
        >
          {displayScore}
        </div>
        <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
          XP EARNED
        </div>
      </div>

      {/* Stats Grid */}
      <div className="result-stats">
        <div className="stat-card glass-card">
          <div className="stat-value" style={{ color: 'var(--neon-green)' }}>
            {accuracy}%
          </div>
          <div className="stat-label">Accuracy</div>
        </div>
        <div className="stat-card glass-card">
          <div className="stat-value" style={{ color: 'var(--neon-orange)' }}>
            🔥 {bestStreak}
          </div>
          <div className="stat-label">Best Streak</div>
        </div>
        <div className="stat-card glass-card">
          <div className="stat-value">{correctCount}</div>
          <div className="stat-label">Correct</div>
        </div>
        <div className="stat-card glass-card">
          <div className="stat-value">{arrowCount}</div>
          <div className="stat-label">Total Arrows</div>
        </div>
      </div>

      {/* Custom Token Reward Display */}
      <div className="prize-card glass-card" style={{ marginTop: '12px', borderColor: 'var(--neon-green)', background: 'rgba(34, 197, 94, 0.02)' }}>
        <div className="prize-amount" style={{ background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-green))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontSize: '2rem', fontWeight: 800 }}>
          {score * 10} BRSH
        </div>
        <div className="prize-label">Loyalty Reward Tokens Earned</div>
      </div>

      {/* Actions */}
      <div className="result-actions" style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', maxWidth: '320px', marginLeft: 'auto', marginRight: 'auto' }}>
        <button className="btn btn-primary btn-lg" onClick={onPlayAgain} style={{ width: '100%' }}>
          🔄 Play Again
        </button>
        <button className="btn btn-ghost btn-sm" onClick={onPlayAgain} style={{ width: '100%' }}>
          🏠 Home
        </button>
      </div>
    </div>
  );
}
