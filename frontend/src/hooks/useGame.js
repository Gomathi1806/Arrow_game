// ================================================
// Brain Rush — useGame Hook
// Core game state machine, puzzle logic, levels
// ================================================

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  INITIAL_LIVES,
} from '../utils/constants';
import * as api from '../utils/api';

import generatedLevels from '../utils/generatedLevels.json';

// Game states
const STATES = {
  IDLE: 'idle',
  COUNTDOWN: 'countdown',
  PLAYING: 'playing',
  PAUSED: 'paused',
  ENDED: 'ended',
};

const DIFFICULTY_LEVELS = {
  easy: [1, 2, 3, 4],
  medium: [3, 4, 5, 6, 7],
  hard: [5, 6, 7, 8, 9],
  extreme: [7, 8, 9, 10],
};

/**
 * Check if the path of an arrow to the edge of the grid is clear.
 */
function isPathClear(grid, row, col, dir, gridSize) {
  if (dir === 'up') {
    for (let r = row - 1; r >= 0; r--) {
      if (grid[r][col] !== null) return false;
    }
  } else if (dir === 'down') {
    for (let r = row + 1; r < gridSize; r++) {
      if (grid[r][col] !== null) return false;
    }
  } else if (dir === 'left') {
    for (let c = col - 1; c >= 0; c--) {
      if (grid[row][c] !== null) return false;
    }
  } else if (dir === 'right') {
    for (let c = col + 1; c < gridSize; c++) {
      if (grid[row][c] !== null) return false;
    }
  }
  return true;
}

export function useGame(hasActivePass = false) {
  const [gameState, setGameState] = useState(STATES.IDLE);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [difficulty, setDifficultyState] = useState('easy');
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [selectedComboIndex, setSelectedComboIndex] = useState(0);
  const [grid, setGrid] = useState([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [streak, setStreak] = useState(0); // number of consecutive moves without collision
  const [bestStreak, setBestStreak] = useState(0);
  const [sessionId, setSessionId] = useState(null);
  const [prizeInfo, setPrizeInfo] = useState(null);
  const [showRefillModal, setShowRefillModal] = useState(false);
  const [countdownNum, setCountdownNum] = useState(3);

  // Scoring/Statistics tracking
  const [levelSeconds, setLevelSeconds] = useState(0);
  const [collisions, setCollisions] = useState(0);
  const [completedScores, setCompletedScores] = useState([]); // scores of completed levels

  const tickIntervalRef = useRef(null);
  const answersRef = useRef([]); // tracks taps for backend auditing
  const livesRef = useRef(INITIAL_LIVES);
  const levelSecondsRef = useRef(0);
  const collisionsRef = useRef(0);
  const difficultyRef = useRef('easy');

  const setDifficulty = useCallback((diff) => {
    setDifficultyState(diff);
    difficultyRef.current = diff;
  }, []);

  // Sync lives ref
  useEffect(() => {
    livesRef.current = lives;
  }, [lives]);

  // Sync level seconds ref
  useEffect(() => {
    levelSecondsRef.current = levelSeconds;
  }, [levelSeconds]);

  // Sync collisions ref
  useEffect(() => {
    collisionsRef.current = collisions;
  }, [collisions]);

  /**
   * Initialize a level grid
   */
  const initLevel = useCallback((levelIdx, comboIdx = null) => {
    let idx = comboIdx;
    if (idx === null) {
      idx = Math.floor(Math.random() * 10);
      setSelectedComboIndex(idx);
    }

    const levelList = DIFFICULTY_LEVELS[difficultyRef.current] || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const actualLevelNum = levelList[levelIdx];
    if (!actualLevelNum) return;

    const levelKey = actualLevelNum.toString();
    const combos = generatedLevels[levelKey];
    const levelConf = combos ? combos[idx] : null;
    if (!levelConf) return;

    const size = levelConf.gridSize;
    const tempGrid = Array(size).fill(null).map(() => Array(size).fill(null));

    levelConf.arrows.forEach((arr) => {
      tempGrid[arr.r][arr.c] = {
        id: arr.id,
        dir: arr.dir,
        r: arr.r,
        c: arr.c,
        isEscaping: false,
        isBlocked: false,
      };
    });

    setGrid(tempGrid);
    setLevelSeconds(0);
    setCollisions(0);
  }, []);

  /**
   * Reset the current level to initial state (doesn't affect lives or score)
   */
  const resetCurrentLevel = useCallback(() => {
    if (gameState !== STATES.PLAYING) return;
    initLevel(currentLevelIndex, selectedComboIndex);
  }, [gameState, currentLevelIndex, selectedComboIndex, initLevel]);

  /**
   * Start the timer ticks
   */
  const startTimer = useCallback(() => {
    if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    tickIntervalRef.current = setInterval(() => {
      setLevelSeconds((s) => s + 1);
    }, 1000);
  }, []);

  /**
   * Stop the timer ticks
   */
  const stopTimer = useCallback(() => {
    if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    tickIntervalRef.current = null;
  }, []);

  // Calculate current level active score
  const getActiveLevelScore = useCallback(() => {
    // Easy decay: 0.1/sec, Medium: 0.2/sec, Hard: 0.4/sec, Extreme: 0.8/sec
    let decayRate = 0.2;
    if (difficulty === 'easy') decayRate = 0.1;
    if (difficulty === 'hard') decayRate = 0.4;
    if (difficulty === 'extreme') decayRate = 0.8;

    const timePenalty = Math.floor(levelSeconds * decayRate);
    const collisionPenalty = collisions * 2;
    return Math.max(10, 100 - timePenalty - collisionPenalty);
  }, [levelSeconds, collisions, difficulty]);

  // Total score = completed level scores + active level score
  const displayScore = completedScores.reduce((sum, s) => sum + s, 0) + (gameState === STATES.PLAYING ? getActiveLevelScore() : 0);

  /**
   * Check if level is fully cleared
   */
  const checkLevelCleared = useCallback((currentGrid) => {
    for (let r = 0; r < currentGrid.length; r++) {
      for (let c = 0; c < currentGrid[r].length; c++) {
        if (currentGrid[r][c] !== null) return false;
      }
    }
    return true;
  }, []);

  /**
   * Tap cell logic
   */
  const tapCell = useCallback((r, c) => {
    if (gameState !== STATES.PLAYING || showRefillModal) return;

    const cell = grid[r]?.[c];
    if (!cell || cell.isEscaping || cell.isBlocked) return;

    const size = grid.length;
    const clear = isPathClear(grid, r, c, cell.dir, size);

    answersRef.current.push({
      level: currentLevelIndex,
      r,
      c,
      dir: cell.dir,
      correct: clear,
      timestamp: Date.now(),
    });

    if (clear) {
      // Escape!
      const updatedGrid = grid.map((row) => row.map((item) => {
        if (item && item.id === cell.id) {
          return { ...item, isEscaping: true };
        }
        return item;
      }));
      setGrid(updatedGrid);
      setStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });

      // Remove after sliding animation completes
      setTimeout(() => {
        setGrid((prevGrid) => {
          const nextGrid = prevGrid.map((row) => row.map((item) => {
            if (item && item.id === cell.id) return null;
            return item;
          }));

          // Check if level cleared
          if (checkLevelCleared(nextGrid)) {
            // Level cleared!
            const finalLvlScore = Math.max(10, 100 - Math.floor(levelSecondsRef.current * (difficulty === 'easy' ? 0.1 : difficulty === 'hard' ? 0.4 : difficulty === 'extreme' ? 0.8 : 0.2)) - collisionsRef.current * 2);
            const nextCompleted = [...completedScores, finalLvlScore];
            setCompletedScores(nextCompleted);

            const nextLvlIndex = currentLevelIndex + 1;
            const maxLvl = DIFFICULTY_LEVELS[difficultyRef.current]?.length || 10;
            if (nextLvlIndex < maxLvl) {
              if (nextLvlIndex === 3 && !hasActivePass) {
                stopTimer();
                setGameState(STATES.PAUSED);
                setShowPaymentPrompt(true);
              } else {
                // Proceed to next level
                setCurrentLevelIndex(nextLvlIndex);
                initLevel(nextLvlIndex);
              }
            } else {
              // Finished all levels! Game complete.
              stopTimer();
              const finalTotalScore = nextCompleted.reduce((sum, s) => sum + s, 0);
              setScore(finalTotalScore);
              setGameState(STATES.ENDED);
            }
          }
          return nextGrid;
        });
      }, 350);
    } else {
      // Blocked / Collision
      const updatedGrid = grid.map((row) => row.map((item) => {
        if (item && item.id === cell.id) {
          return { ...item, isBlocked: true };
        }
        return item;
      }));
      setGrid(updatedGrid);
      setStreak(0);
      setCollisions((col) => col + 1);

      const nextLives = livesRef.current - 1;
      setLives(nextLives);
      livesRef.current = nextLives;

      // Reset block shake class
      setTimeout(() => {
        setGrid((prevGrid) => prevGrid.map((row) => row.map((item) => {
          if (item && item.id === cell.id) {
            return { ...item, isBlocked: false };
          }
          return item;
        })));
      }, 400);

      if (nextLives <= 0) {
        stopTimer();
        setShowRefillModal(true);
      }
    }
  }, [grid, gameState, currentLevelIndex, completedScores, difficulty, initLevel, stopTimer, checkLevelCleared, showRefillModal]);

  /**
   * Start the game
   */
  const startGame = useCallback((sid) => {
    setSessionId(sid);
    setScore(0);
    setLives(INITIAL_LIVES);
    livesRef.current = INITIAL_LIVES;
    setStreak(0);
    setBestStreak(0);
    setCurrentLevelIndex(0);
    setCompletedScores([]);
    setPrizeInfo(null);
    setShowRefillModal(false);
    answersRef.current = [];

    setGameState(STATES.COUNTDOWN);
    setCountdownNum(3);

    let count = 3;
    const interval = setInterval(() => {
      count--;
      if (count > 0) {
        setCountdownNum(count);
      } else {
        clearInterval(interval);
        setCountdownNum(0);
        setGameState(STATES.PLAYING);
        initLevel(0);
        startTimer();
      }
    }, 800);
  }, [initLevel, startTimer]);

  /**
   * End the game (manual completion or exit)
   */
  const endGame = useCallback(async () => {
    stopTimer();
    setGameState(STATES.ENDED);

    if (sessionId) {
      try {
        const finalScore = displayScore;
        const result = await api.endGame(sessionId, finalScore, answersRef.current);
        setPrizeInfo(result);
      } catch (err) {
        console.error('Failed to submit score:', err);
        setPrizeInfo({
          verified: false,
          score: displayScore,
          prize: '0.00',
          error: err.message,
        });
      }
    }
  }, [sessionId, displayScore, stopTimer]);

  // Auto end-game when state transitions to ENDED
  useEffect(() => {
    if (gameState === STATES.ENDED && sessionId && !prizeInfo) {
      (async () => {
        try {
          const finalScore = displayScore;
          const result = await api.endGame(sessionId, finalScore, answersRef.current);
          setPrizeInfo(result);
        } catch (err) {
          console.error('Failed to submit score:', err);
          setPrizeInfo({ verified: false, score: displayScore, prize: '0.00' });
        }
      })();
    }
  }, [gameState, sessionId, displayScore, prizeInfo]);

  /**
   * Resume game after lives refill
   */
  const resumeAfterRefill = useCallback((newLives = 3) => {
    setLives(newLives);
    livesRef.current = newLives;
    setShowRefillModal(false);
    setGameState(STATES.PLAYING);
    startTimer();
  }, [startTimer]);

  /**
   * Decline refill — triggers Game Over immediately
   */
  const declineRefill = useCallback(() => {
    setShowRefillModal(false);
    setGameState(STATES.ENDED);
  }, []);

  /**
   * Unlock and continue the game to Level 4 after purchasing pass
   */
  const unlockAndContinue = useCallback(() => {
    setShowPaymentPrompt(false);
    setGameState(STATES.PLAYING);
    setCurrentLevelIndex(3);
    initLevel(3);
    startTimer();
  }, [initLevel, startTimer]);

  /**
   * Reset game to home screen
   */
  const resetGame = useCallback(() => {
    stopTimer();
    setGameState(STATES.IDLE);
    setScore(0);
    setLives(INITIAL_LIVES);
    livesRef.current = INITIAL_LIVES;
    setStreak(0);
    setBestStreak(0);
    setCurrentLevelIndex(0);
    setCompletedScores([]);
    setPrizeInfo(null);
    setShowRefillModal(false);
    answersRef.current = [];
  }, [stopTimer]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    };
  }, []);

  return {
    // State
    gameState,
    difficulty,
    grid,
    score: displayScore,
    lives,
    streak,
    bestStreak,
    sessionId,
    prizeInfo,
    showRefillModal,
    showPaymentPrompt,
    countdownNum,
    currentLevelIndex,
    totalLevels: DIFFICULTY_LEVELS[difficulty]?.length || 10,
    correctCount: answersRef.current.filter(a => a.correct).length,
    arrowCount: answersRef.current.length,

    // Actions
    setDifficulty,
    startGame,
    tapCell,
    resetCurrentLevel,
    unlockAndContinue,
    endGame,
    resetGame,
    resumeAfterRefill,
    declineRefill,

    // Constants
    STATES,
  };
}
