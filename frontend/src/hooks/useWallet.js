// ================================================
// Brain Rush — useWallet Hook
// MiniPay wallet detection, balance reading
// ================================================

import { useAccount, useReadContract, useChainId, useSwitchChain } from 'wagmi';
import { formatUnits } from 'viem';
import { NETWORK, ERC20_ABI, USDC_DECIMALS } from '../utils/constants';
import { isMiniPay } from '../wagmiConfig';

export function useWallet() {
  const { address, isConnected, isConnecting } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();

  // Read USDC balance
  const { data: balanceRaw, refetch: refetchBalance } = useReadContract({
    address: NETWORK.usdc,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
      refetchInterval: 10000, // Refresh every 10s
    },
  });

  const balance = balanceRaw ? formatUnits(balanceRaw, USDC_DECIMALS) : '0.00';
  const balanceFormatted = parseFloat(balance).toFixed(2);

  // Check if on correct network
  const isCorrectNetwork = chainId === NETWORK.chainId;

  // Truncate address for display
  const addressDisplay = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : '';

  return {
    address,
    addressDisplay,
    isConnected,
    isConnecting,
    balance: balanceFormatted,
    balanceRaw,
    isCorrectNetwork,
    isMiniPay: isMiniPay(),
    refetchBalance,
    chainId,
    switchChain,
  };
}
