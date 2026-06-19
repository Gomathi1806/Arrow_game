// ================================================
// Brain Rush — usePayment Hook
// ERC-3009 signing + backend API calls
// ================================================

import { useState, useCallback } from 'react';
import { useAccount, useWalletClient, usePublicClient } from 'wagmi';
import { getWalletClient, switchChain } from '@wagmi/core';
import { keccak256, encodePacked, encodeFunctionData } from 'viem';
import {
  NETWORK,
  ENTRY_FEE,
  LIVES_REFILL_FEE,
  TREASURY_ADDRESS,
  ERC20_ABI,
} from '../utils/constants';
import { wagmiConfig } from '../wagmiConfig';
import * as api from '../utils/api';

/**
 * Generate a random bytes32 nonce
 */
function generateNonce() {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  return '0x' + Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function usePayment() {
  const { address } = useAccount();
  const { data: walletClient } = useWalletClient({ chainId: NETWORK.chainId });
  const publicClient = usePublicClient({ chainId: NETWORK.chainId });
  const [isPayingEntry, setIsPayingEntry] = useState(false);
  const [isPayingRefill, setIsPayingRefill] = useState(false);
  const [isClaimingPrize, setIsClaimingPrize] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [isFreePlayEligible, setIsFreePlayEligible] = useState(true);
  const [hasActivePass, setHasActivePass] = useState(false);
  const [passExpiry, setPassExpiry] = useState(0);
  const [isBuyingPass, setIsBuyingPass] = useState(false);

  /**
   * Get a working wallet client, with automatic chain switching.
   * Falls back to @wagmi/core's getWalletClient if the hook value is stale.
   */
  const getClient = useCallback(async () => {
    // Try the reactive hook value first
    if (walletClient) return walletClient;

    // Hook value is stale/undefined — try switching to the correct chain first
    try {
      await switchChain(wagmiConfig, { chainId: NETWORK.chainId });
    } catch (e) {
      console.warn('Chain switch attempt failed (may already be on correct chain):', e.message);
    }

    // Now fetch the wallet client dynamically
    try {
      const client = await getWalletClient(wagmiConfig, { chainId: NETWORK.chainId });
      if (client) return client;
    } catch (e) {
      console.error('Failed to get wallet client:', e.message);
    }

    throw new Error(
      `Please switch your wallet to ${NETWORK.name} and try again`
    );
  }, [walletClient]);

  /**
   * Sign an ERC-3009 TransferWithAuthorization
   */
  const signTransferAuth = useCallback(
    async (value) => {
      const client = await getClient();

      const from = client.account.address;
      const to = TREASURY_ADDRESS;
      const nonce = generateNonce();
      const validAfter = 0n;
      const validBefore = BigInt(Math.floor(Date.now() / 1000) + 3600); // 1 hour

      // EIP-712 domain for USDC
      const domain = {
        name: NETWORK.eip712Name,
        version: NETWORK.eip712Version,
        chainId: BigInt(NETWORK.chainId),
        verifyingContract: NETWORK.usdc,
      };

      const message = {
        from,
        to,
        value,
        validAfter,
        validBefore,
        nonce,
      };

      // Sign the typed data
      const signature = await client.signTypedData({
        domain,
        types: TRANSFER_WITH_AUTHORIZATION_TYPEHASH,
        primaryType: 'TransferWithAuthorization',
        message,
      });

      // Split signature into v, r, s
      const r = `0x${signature.slice(2, 66)}`;
      const s = `0x${signature.slice(66, 130)}`;
      const v = parseInt(signature.slice(130, 132), 16);

      return {
        from,
        to,
        value: value.toString(),
        validAfter: validAfter.toString(),
        validBefore: validBefore.toString(),
        nonce,
        v,
        r,
        s,
      };
    },
    [getClient]
  );

  /**
   * Check if player is eligible for a free play
   */
  const checkFreePlayEligibility = useCallback(async (playerAddress) => {
    const addr = playerAddress || address;
    if (!addr) return;
    try {
      const { eligible } = await api.checkFreePlayEligible(addr);
      setIsFreePlayEligible(eligible);
    } catch (err) {
      console.error('Failed to check free play eligibility:', err);
    }
  }, [address]);

  /**
   * Pay entry fee and start game
   */
  const payEntryFee = useCallback(
    async (difficulty) => {
      setIsPayingEntry(true);
      setPaymentError(null);

      try {
        if (isFreePlayEligible) {
          if (!address) throw new Error('Wallet address not connected');
          const result = await api.payEntryFee({
            from: address,
            difficulty,
            isFreePlay: true,
          });
          // Testing mode: keep all plays free
          return result;
        }

        const signatureData = await signTransferAuth(ENTRY_FEE);
        const result = await api.payEntryFee({
          ...signatureData,
          difficulty,
        });
        return result; // { sessionId, txHash }
      } catch (err) {
        console.error('Entry fee payment failed:', err);
        setPaymentError(err.message);
        throw err;
      } finally {
        setIsPayingEntry(false);
      }
    },
    [isFreePlayEligible, address, signTransferAuth]
  );

  /**
   * Pay lives refill fee
   */
  const payLivesRefill = useCallback(
    async (sessionId) => {
      setIsPayingRefill(true);
      setPaymentError(null);

      try {
        const client = await getClient();
        if (!address) throw new Error('Wallet not connected');

        const data = encodeFunctionData({
          abi: ERC20_ABI,
          functionName: 'transfer',
          args: [TREASURY_ADDRESS, LIVES_REFILL_FEE],
        });

        const txHash = await client.sendTransaction({
          account: address,
          to: NETWORK.usdc,
          data,
          feeCurrency: NETWORK.usdc,
        });

        if (publicClient) {
          await publicClient.waitForTransactionReceipt({ hash: txHash });
        }

        const result = await api.refillLives(sessionId, { txHash });
        return result; // { success, lives, txHash }
      } catch (err) {
        console.error('Lives refill payment failed:', err);
        setPaymentError(err.message);
        throw err;
      } finally {
        setIsPayingRefill(false);
      }
    },
    [getClient, address, publicClient]
  );

  /**
   * Claim prize payout
   */
  const claimPrize = useCallback(async (sessionId) => {
    setIsClaimingPrize(true);
    setPaymentError(null);

    try {
      const result = await api.claimPrize(sessionId);
      return result; // { success, txHash, amount }
    } catch (err) {
      console.error('Prize claim failed:', err);
      setPaymentError(err.message);
      throw err;
    } finally {
      setIsClaimingPrize(false);
    }
  }, []);

  /**
   * Check if player has an active 24h pass
   */
  const checkPassStatus = useCallback(async (playerAddress) => {
    const addr = playerAddress || address;
    if (!addr) return false;
    try {
      const { hasActivePass: active, expiry } = await api.getPassStatus(addr);
      setHasActivePass(active);
      setPassExpiry(expiry);
      return active;
    } catch (err) {
      console.error('Failed to check pass status:', err);
      return false;
    }
  }, [address]);

  /**
   * Purchase a 24h pass using ERC-3009 signature
   */
  const purchasePass = useCallback(async () => {
    setIsBuyingPass(true);
    setPaymentError(null);

    try {
      const client = await getClient();
      if (!address) throw new Error('Wallet not connected');

      const data = encodeFunctionData({
        abi: ERC20_ABI,
        functionName: 'transfer',
        args: [TREASURY_ADDRESS, ENTRY_FEE],
      });

      const txHash = await client.sendTransaction({
        account: address,
        to: NETWORK.usdc,
        data,
        feeCurrency: NETWORK.usdc,
      });

      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash: txHash });
      }

      const result = await api.buyPass({
        address,
        txHash,
      });

      setHasActivePass(true);
      setPassExpiry(result.expiry);
      return result; // { success, txHash, expiry }
    } catch (err) {
      console.error('Pass purchase failed:', err);
      setPaymentError(err.message);
      throw err;
    } finally {
      setIsBuyingPass(false);
    }
  }, [getClient, address, publicClient]);

  return {
    payEntryFee,
    payLivesRefill,
    claimPrize,
    isPayingEntry,
    isPayingRefill,
    isClaimingPrize,
    paymentError,
    isFreePlayEligible,
    checkFreePlayEligibility,
    hasActivePass,
    passExpiry,
    isBuyingPass,
    checkPassStatus,
    purchasePass,
    clearError: () => setPaymentError(null),
  };
}
