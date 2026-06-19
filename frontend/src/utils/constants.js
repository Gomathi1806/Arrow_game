// ================================================
// Brain Rush — Constants & Configuration
// ================================================

// --- Network Config ---
export const NETWORKS = {
  mainnet: {
    chainId: 42220,
    name: 'Celo Mainnet',
    rpcUrl: 'https://forno.celo.org',
    usdc: '0xcebA9300f2b948710d2653dD7B07f33A8B32118C',
    explorerUrl: 'https://celoscan.io',
    eip712Name: 'USD Coin',
    eip712Version: '1',
  },
  sepolia: {
    chainId: 44787, // Alfajores (closest available testnet in viem)
    name: 'Celo Alfajores Testnet',
    rpcUrl: 'https://alfajores-forno.celo-testnet.org',
    usdc: '0x874069fa1eb16d44d622f2e0ca25eea172369bc1', // testnet stablecoin
    explorerUrl: 'https://alfajores.celoscan.io',
    eip712Name: 'Celo Dollar',
    eip712Version: '1',
  },
  baseSepolia: {
    chainId: 84532,
    name: 'Base Sepolia Testnet',
    rpcUrl: 'https://sepolia.base.org',
    usdc: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
    explorerUrl: 'https://sepolia.basescan.org',
    eip712Name: 'USDC',
    eip712Version: '2',
  },
};

// Active network — change this for mainnet
export const ACTIVE_NETWORK = 'sepolia';
export const NETWORK = NETWORKS[ACTIVE_NETWORK];

// --- Payment Config ---
export const USDC_DECIMALS = ACTIVE_NETWORK === 'baseSepolia' ? 6 : 18;
export const ENTRY_FEE = USDC_DECIMALS === 6 ? 100000n : 100000000000000000n; // 0.10 USDC (6 dec) or 0.10 cUSD (18 dec)
export const ENTRY_FEE_DISPLAY = '0.10';
export const LIVES_REFILL_FEE = USDC_DECIMALS === 6 ? 50000n : 50000000000000000n; // 0.05 USDC (6 dec) or 0.05 cUSD (18 dec)
export const LIVES_REFILL_FEE_DISPLAY = '0.05';

export const PLATFORM_CUT = 0.15; // 15%

// --- ERC-20 ABI (minimal) ---
export const ERC20_ABI = [
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'name',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    name: 'decimals',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
];

// --- ERC-3009 Type Hash for EIP-712 ---
export const TRANSFER_WITH_AUTHORIZATION_TYPEHASH = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ],
};

// --- Game Difficulty Config ---
export const DIFFICULTIES = {
  easy: {
    name: 'Easy',
    timePerArrow: 2200, // ms
    baseXP: 10,
    prizeRate: 0.001, // USDC per XP
    color: 'easy',
    emoji: '🟢',
  },
  medium: {
    name: 'Medium',
    timePerArrow: 1500,
    baseXP: 15,
    prizeRate: 0.0015,
    color: 'medium',
    emoji: '🔵',
  },
  hard: {
    name: 'Hard',
    timePerArrow: 900,
    baseXP: 25,
    prizeRate: 0.0025,
    color: 'hard',
    emoji: '🟠',
  },
  extreme: {
    name: 'Extreme',
    timePerArrow: 550,
    baseXP: 40,
    prizeRate: 0.004,
    color: 'extreme',
    emoji: '🔴',
  },
};

// --- Arrow Directions ---
export const DIRECTIONS = ['up', 'down', 'left', 'right'];

export const ARROW_SYMBOLS = {
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
};

export const ARROW_KEYS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

// --- Game Config ---
export const INITIAL_LIVES = 3;
export const STREAK_THRESHOLD = 3; // 3+ correct for 2× multiplier
export const STREAK_MULTIPLIER = 2;

export const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');

// --- Treasury Address ---
export const TREASURY_ADDRESS = import.meta.env.VITE_TREASURY_ADDRESS || '0xYOUR_TREASURY_ADDRESS';
