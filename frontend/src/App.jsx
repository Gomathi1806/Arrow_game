// ================================================
// Brain Rush — Main App Component
// Screen routing + global state orchestration
// ================================================

import { useCallback, useEffect } from 'react';
import { useAutoConnect } from './wagmiConfig';
import { useWallet } from './hooks/useWallet';
import { useGame } from './hooks/useGame';
import { usePayment } from './hooks/usePayment';
import { HomeScreen } from './components/HomeScreen';
import { GameBoard } from './components/GameBoard';
import { ResultScreen } from './components/ResultScreen';
import { LivesRefillModal } from './components/LivesRefillModal';
import { PassPurchaseModal } from './components/PassPurchaseModal';

function App() {
  // Auto-connect wallet (required by MiniPay)
  useAutoConnect();

  // Hooks
  const wallet = useWallet();
  const payment = usePayment();
  const game = useGame(payment.hasActivePass);

  // Fetch free play eligibility and pass status when wallet address changes
  useEffect(() => {
    if (wallet.address) {
      payment.checkFreePlayEligibility(wallet.address);
      payment.checkPassStatus(wallet.address);
    }
  }, [wallet.address, payment.checkFreePlayEligibility, payment.checkPassStatus]);

  /**
   * Handle Play: sign entry fee → start game
   */
  const handlePlay = useCallback(
    async (difficulty) => {
      game.setDifficulty(difficulty);

      try {
        // Pay entry fee via ERC-3009 signature (or free play bypass)
        const result = await payment.payEntryFee(difficulty);
        // Start the game with the session ID from backend
        game.startGame(result.sessionId);
      } catch (err) {
        console.error('Failed to start game:', err);
        // Payment error is already set in usePayment hook
      }
    },
    [game, payment]
  );

  /**
   * Handle Lives Refill
   */
  const handleRefill = useCallback(async () => {
    try {
      const result = await payment.payLivesRefill(game.sessionId);
      game.resumeAfterRefill(result.lives);
      wallet.refetchBalance();
    } catch (err) {
      console.error('Refill failed:', err);
    }
  }, [game, payment, wallet]);

  /**
   * Handle Play Again
   */
  const handlePlayAgain = useCallback(() => {
    game.resetGame();
    wallet.refetchBalance();
  }, [game, wallet]);

  /**
   * Handle Pass Purchase
   */
  const handlePurchasePass = useCallback(async () => {
    try {
      await payment.purchasePass();
      game.unlockAndContinue();
      wallet.refetchBalance();
    } catch (err) {
      console.error('Pass purchase failed:', err);
    }
  }, [payment, game, wallet]);

  // Determine which screen to show
  const renderScreen = () => {
    switch (game.gameState) {
      case game.STATES.IDLE:
        return (
          <HomeScreen
            wallet={wallet}
            onPlay={handlePlay}
            isPayingEntry={payment.isPayingEntry}
            paymentError={payment.paymentError}
            isFreePlayEligible={payment.isFreePlayEligible}
          />
        );

      case game.STATES.COUNTDOWN:
      case game.STATES.PLAYING:
        return (
          <>
            <GameBoard
              grid={game.grid}
              currentLevelIndex={game.currentLevelIndex}
              totalLevels={game.totalLevels}
              score={game.score}
              lives={game.lives}
              streak={game.streak}
              gameState={game.gameState}
              countdownNum={game.countdownNum}
              onTapCell={game.tapCell}
              onResetLevel={game.resetCurrentLevel}
              onBack={game.resetGame}
              STATES={game.STATES}
            />
            {game.showRefillModal && (
              <LivesRefillModal
                onRefill={handleRefill}
                onDecline={game.declineRefill}
                isPayingRefill={payment.isPayingRefill}
                streak={game.streak}
              />
            )}
            {game.showPaymentPrompt && (
              <PassPurchaseModal
                onPurchase={handlePurchasePass}
                onDecline={game.resetGame}
                isBuyingPass={payment.isBuyingPass}
              />
            )}
          </>
        );

      case game.STATES.ENDED:
        return (
          <ResultScreen
            score={game.score}
            correctCount={game.correctCount}
            arrowCount={game.arrowCount}
            bestStreak={game.bestStreak}
            difficulty={game.difficulty}
            onPlayAgain={handlePlayAgain}
          />
        );

      default:
        return null;
    }
  };

  return <div className="app-container">{renderScreen()}</div>;
}

export default App;
