import { createPublicClient, createWalletClient, http, formatUnits } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { USDC_ABI, CHAIN_CONFIG } from './celoConfig.js';

/** USDC uses 6 decimals */
const USDC_DECIMALS = 6;

/** Base rate per XP point, keyed by difficulty (in USDC, human-readable) */
const BASE_RATES = {
  easy: 0.001,
  medium: 0.0015,
  hard: 0.0025,
  extreme: 0.004,
};

/** Platform takes 15 % of every prize payout */
const PLATFORM_CUT = 0.15;

/**
 * Handles all USDC payment operations on Celo.
 */
export class PaymentService {
  /**
   * @param {'mainnet' | 'sepolia'} network
   */
  constructor(network) {
    const config = CHAIN_CONFIG[network];
    if (!config) throw new Error(`Unknown network: ${network}`);

    this.network = network;
    this.usdcAddress = config.usdc;
    this.treasuryAddress = process.env.TREASURY_ADDRESS;

    if (!this.treasuryAddress) {
      throw new Error('TREASURY_ADDRESS not set in environment');
    }

    const privateKey = process.env.TREASURY_PRIVATE_KEY;
    if (!privateKey) {
      throw new Error('TREASURY_PRIVATE_KEY not set in environment');
    }

    this.account = privateKeyToAccount(privateKey);

    this.publicClient = createPublicClient({
      chain: config.chain,
      transport: http(config.rpcUrl),
    });

    this.walletClient = createWalletClient({
      account: this.account,
      chain: config.chain,
      transport: http(config.rpcUrl),
    });

    console.log(`💳 PaymentService initialised on ${network}`);
    console.log(`   USDC contract: ${this.usdcAddress}`);
    console.log(`   Treasury:      ${this.treasuryAddress}`);
  }

  /**
   * Submit a pre-signed ERC-3009 transferWithAuthorization to the chain.
   * The player signs off-chain; the backend relays it.
   */
  async executeTransferWithAuth({ from, to, value, validAfter, validBefore, nonce, v, r, s }) {
    // Safety checks
    if (to.toLowerCase() !== this.treasuryAddress.toLowerCase()) {
      throw new Error('Transfer recipient must be the treasury address');
    }

    console.log(`📝 Executing transferWithAuthorization from ${from} — value ${value}`);

    if (process.env.MOCK_BLOCKCHAIN === 'true') {
      console.log(`[MOCK MODE] Simulating transferWithAuthorization on-chain`);
      const mockTxHash = `0xmock_transfer_${Math.random().toString(36).substring(2, 15)}`;
      console.log(`[MOCK MODE] Generated mock tx: ${mockTxHash}`);
      return mockTxHash;
    }

    const { request } = await this.publicClient.simulateContract({
      address: this.usdcAddress,
      abi: USDC_ABI,
      functionName: 'transferWithAuthorization',
      args: [from, to, BigInt(value), BigInt(validAfter), BigInt(validBefore), nonce, v, r, s],
      account: this.account,
    });

    const txHash = await this.walletClient.writeContract(request);

    console.log(`✅ transferWithAuthorization tx: ${txHash}`);
    return txHash;
  }

  // ────────────────────────────────────────────
  // Prize payout (standard ERC-20 transfer)
  // ────────────────────────────────────────────

  /**
   * Send USDC from the treasury to a player as a prize payout.
   */
  async sendPrize(playerAddress, amount) {
    console.log(`🏆 Sending prize of ${formatUnits(amount, USDC_DECIMALS)} USDC to ${playerAddress}`);

    if (process.env.MOCK_BLOCKCHAIN === 'true') {
      console.log(`[MOCK MODE] Simulating prize payout transfer on-chain`);
      const mockTxHash = `0xmock_prize_${Math.random().toString(36).substring(2, 15)}`;
      console.log(`[MOCK MODE] Generated mock tx: ${mockTxHash}`);
      return mockTxHash;
    }

    const { request } = await this.publicClient.simulateContract({
      address: this.usdcAddress,
      abi: USDC_ABI,
      functionName: 'transfer',
      args: [playerAddress, BigInt(amount)],
      account: this.account,
    });

    const txHash = await this.walletClient.writeContract(request);

    console.log(`✅ Prize payout tx: ${txHash}`);
    return txHash;
  }

  // ────────────────────────────────────────────
  // Balance helper
  // ────────────────────────────────────────────

  /**
   * Read the USDC balance of any address.
   */
  async getBalance(address) {
    const balance = await this.publicClient.readContract({
      address: this.usdcAddress,
      abi: USDC_ABI,
      functionName: 'balanceOf',
      args: [address],
    });
    return balance;
  }

  // ────────────────────────────────────────────
  // Prize calculation
  // ────────────────────────────────────────────

  /**
   * Calculate the USDC prize (in smallest units) for a given score and difficulty.
   *
   * Formula:
   *   gross = score × baseRate
   *   net   = gross × (1 − platformCut)
   *   return net expressed as BigInt with 6 decimals
   */
  calculatePrize(score, difficulty) {
    const baseRate = BASE_RATES[difficulty] || BASE_RATES.easy;

    const grossUsdc = score * baseRate;
    const netUsdc = grossUsdc * (1 - PLATFORM_CUT);

    // Convert to smallest USDC units (6 decimals) and return as BigInt
    const smallestUnits = Math.floor(netUsdc * 10 ** USDC_DECIMALS);
    return BigInt(smallestUnits);
  }

  /**
   * Verify an on-chain transfer transaction receipt.
   *
   * @param {string} txHash
   * @param {string} expectedFrom
   * @param {bigint} expectedValue
   */
  async verifyTransferTx(txHash, expectedFrom, expectedValue) {
    if (process.env.MOCK_BLOCKCHAIN === 'true') {
      console.log(`[MOCK MODE] Simulating validation of tx ${txHash}`);
      return true;
    }

    try {
      const receipt = await this.publicClient.getTransactionReceipt({ hash: txHash });
      if (!receipt || receipt.status !== 'success') {
        throw new Error('Transaction failed or not found');
      }

      const tx = await this.publicClient.getTransaction({ hash: txHash });
      if (!tx) {
        throw new Error('Transaction details not found');
      }

      // Check sender matches expectedFrom (case-insensitive)
      if (tx.from.toLowerCase() !== expectedFrom.toLowerCase()) {
        throw new Error(`Sender mismatch: expected ${expectedFrom}, got ${tx.from}`);
      }

      // Verify it was sent to the stablecoin contract address
      if (tx.to.toLowerCase() !== this.usdcAddress.toLowerCase()) {
        throw new Error(`Recipient mismatch: expected stablecoin contract ${this.usdcAddress}, got ${tx.to}`);
      }

      // Decode transaction input (transfer(address,uint256))
      // Transfer function selector: 0xa9059cbb
      if (!tx.input.startsWith('0xa9059cbb')) {
        throw new Error('Transaction input is not an ERC-20 transfer call');
      }

      // Input has 4 bytes method + 32 bytes recipient + 32 bytes value
      // Recipient is from byte 16 to 36 (hex chars 34 to 74)
      const recipientHex = '0x' + tx.input.slice(34, 74);
      // Value is from byte 36 to 68 (hex chars 74 to 138)
      const valueHex = '0x' + tx.input.slice(74, 138);
      const value = BigInt(valueHex);

      // Check recipient matches treasury address
      if (recipientHex.toLowerCase() !== this.treasuryAddress.toLowerCase()) {
        throw new Error(`Treasury recipient mismatch: expected ${this.treasuryAddress}, got ${recipientHex}`);
      }

      // Check value matches expected value
      if (value !== expectedValue) {
        throw new Error(`Value mismatch: expected ${expectedValue.toString()}, got ${value.toString()}`);
      }

      return true;
    } catch (err) {
      console.error(`❌ Transaction verification failed for ${txHash}:`, err.message);
      throw new Error(`Transaction verification failed: ${err.message}`);
    }
  }
}

