// ================================================
// Brain Rush — Wagmi Configuration for MiniPay
// ================================================

import { http, createConfig } from 'wagmi';
import { celo, celoAlfajores, baseSepolia } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { useEffect, useRef } from 'react';
import { useConnect, useConnectors } from 'wagmi';

// Wagmi config — supports Celo Mainnet + Alfajores Testnet + Base Sepolia
export const wagmiConfig = createConfig({
  chains: [celo, celoAlfajores, baseSepolia],
  connectors: [injected()],
  transports: {
    [celo.id]: http(),
    [celoAlfajores.id]: http(),
    [baseSepolia.id]: http(),
  },
});

/**
 * Auto-connect hook for MiniPay
 * MiniPay requires apps to auto-connect — do NOT show a "Connect Wallet" button.
 * Uses a ref guard to ensure connection only happens once.
 */
export function useAutoConnect() {
  const connectors = useConnectors();
  const { connect } = useConnect();
  const hasConnected = useRef(false);

  useEffect(() => {
    if (!hasConnected.current && connectors.length > 0) {
      hasConnected.current = true;
      connect({ connector: connectors[0] });
    }
  }, [connectors, connect]);
}

/**
 * Detect if running inside MiniPay
 */
export function isMiniPay() {
  return typeof window !== 'undefined' && window.ethereum?.isMiniPay === true;
}
