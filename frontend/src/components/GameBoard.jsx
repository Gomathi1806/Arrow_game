// ================================================
// Brain Rush — GameBoard Component
// Core gameplay: puzzle grid, escape animations
// ================================================

import { useEffect, useCallback } from 'react';
import { ARROW_SYMBOLS } from '../utils/constants';

export function GameBoard({
  grid,
  currentLevelIndex,
  totalLevels,
  score,
  lives,
  streak,
  gameState,
  countdownNum,
  onTapCell,
  onResetLevel,
  onBack,
  STATES,
}) {
  // Countdown splash
  if (gameState === STATES.COUNTDOWN) {
    return (
      <div className="countdown-splash">
        {countdownNum > 0 ? (
          <span className="countdown-number text-gradient" key={countdownNum}>
            {countdownNum}
          </span>
        ) : (
          <span className="countdown-go text-gradient-fire">GO!</span>
        )}
      </div>
    );
  }

  const gridSize = grid?.length || 3;

  return (
    <div className="screen game-board">
      {/* HUD */}
      <div className="game-hud">
        <div className="hud-item">
          <div className="hud-label">Level</div>
          <div className="hud-value level mono">
            {currentLevelIndex + 1}/{totalLevels}
          </div>
        </div>

        <div className="hud-item">
          <div className="hud-label">Score</div>
          <div className="hud-value score mono">{score}</div>
        </div>

        <div className="hud-item">
          <div className="hud-label">Lives</div>
          <div className="lives-container">
            {[...Array(3)].map((_, i) => (
              <span
                key={i}
                className={`life-heart ${i >= lives ? 'lost' : ''}`}
              >
                ❤️
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Grid Container */}
      <div className="grid-container-outer">
        <div
          className="puzzle-grid"
          style={{
            gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
            gridTemplateRows: `repeat(${gridSize}, 1fr)`,
          }}
        >
          {grid.map((row, rIdx) =>
            row.map((cell, cIdx) => (
              <div
                key={`${rIdx}-${cIdx}`}
                className={`grid-cell ${cell ? 'has-arrow' : 'empty'}`}
                onClick={() => cell && onTapCell(rIdx, cIdx)}
              >
                {cell && (
                  <div
                    className={`arrow-item ${cell.dir} ${
                      cell.isEscaping ? `escaping-${cell.dir}` : ''
                    } ${cell.isBlocked ? 'blocked' : ''}`}
                  >
                    <span className="arrow-text">{ARROW_SYMBOLS[cell.dir]}</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="controls-bar">
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', width: '100%', maxWidth: '320px' }}>
          <button className="btn btn-secondary btn-sm" onClick={onBack} style={{ flex: 1 }}>
            ⬅ BACK
          </button>
          <button className="btn btn-secondary btn-sm" onClick={onResetLevel} style={{ flex: 1 }}>
            🔄 RESET
          </button>
        </div>
        <p className="controls-hint">Tap arrows to slide them off the board. Do not collide!</p>
      </div>
    </div>
  );
}
