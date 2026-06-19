# 🏹 Arrows - Puzzle Escape (on Celo / MiniPay)

A spatial reasoning logic puzzle game built as a **MiniPay mini app** on the **Celo blockchain** featuring a 24-Hour Pass paywall powered by the **x402 + ERC-3009 signature stack**.

---

## 🎮 How It Works & Game Rules

1. **The Board**: The game displays a grid of cells (ranging from 3x3 up to 7x7 depending on the level). Cells contain arrow tokens pointing in one of the cardinal directions (`↑`, `↓`, `←`, `→`).
2. **Move Logic**: Tap an arrow. If its path in the direction it's pointing is completely clear, it slides off the board and escapes. If blocked by another arrow, it shakes, flashes red, and you lose 1 life.
3. **Winning**: Clear all arrows off the board to complete a level.
4. **Lives & Resets**: Start with 3 lives. You can reset a layout at any time to try a different order of moves without losing lives. If you run out of lives, you can pay a refill fee (0.05 cUSD) to continue or end your run.
5. **Difficulty Selection**:
   - **Easy**: Levels 1–4
   - **Medium**: Levels 3–7
   - **Hard**: Levels 5–9
   - **Extreme**: Levels 7–10
6. **Rewards**: Completion scores earn you custom **BRSH** loyalty tokens calculated as `Score × 10`. Payout options for stablecoins are disabled.

---

## 🎫 Paywall & 24-Hour Pass

- **Free Tier**: The first 3 levels are completely free to play in all categories.
- **Pass Requirement**: To proceed to Level 4 and above, players must hold an active **24-Hour Pass** (0.10 cUSD/USDC).
- **Payment Stack**: Using **x402 + ERC-3009**, players sign a gasless off-chain authorization (`transferWithAuthorization`) which the backend relays on-chain to our treasury.
- **Pass Validity**: Once purchased, the pass grants unlimited play access across all levels and categories for 24 hours.

---

## 🏗️ Project Architecture

```
Brain_rush_celo_game/
├── frontend/          ← Vite + React game UI
│   ├── src/
│   │   ├── components/   ← HomeScreen, GameBoard, ResultScreen, LivesRefillModal, PassPurchaseModal
│   │   ├── hooks/        ← useGame, useWallet, usePayment
│   │   └── utils/        ← constants, API client, generatedLevels.json
│   └── index.html
├── backend/           ← Node.js + Express payment server
│   ├── src/
│   │   ├── index.js         ← Server entry
│   │   ├── routes.js        ← API endpoints
│   │   ├── paymentService.js ← ERC-3009 on-chain logic
│   │   ├── sessionStore.js  ← Game sessions + nonce tracking
│   │   └── celoConfig.js    ← USDC ABI + chain config
│   └── .env.example
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- A wallet connected to Celo Alfajores Testnet with some testnet stablecoins (cUSD) or running in `MOCK_BLOCKCHAIN=true` mode.

### Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Copy the environment variables:
   ```bash
   cp .env.example .env
   ```
3. Update `.env` (by default, `MOCK_BLOCKCHAIN=true` is set for easy local testing without wallet funds).
4. Run:
   ```bash
   npm install
   ```
5. Start development server:
   ```bash
   npm run dev
   ```

### Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Run:
   ```bash
   npm install
   ```
3. Start development server:
   ```bash
   npm run dev
   ```
4. Open the game in your browser at `http://localhost:5173`.

---

## 📲 Testing on MiniPay

1. Start both backend and frontend servers locally.
2. Run `ngrok http 5173` to expose your local frontend.
3. Open the Opera Mini browser with **MiniPay** on your phone.
4. Go to Settings, tap the version number 5 times to enable Developer Mode.
5. Select "Load Test Page" and enter your ngrok URL.

---

## 💰 Payment & Session Flow

| Step | Endpoint | What Happens |
|------|----------|-------------|
| 1 | `POST /api/pay` | Starts a session. Automatically free if starting level is < 4, otherwise verified pass required. |
| 2 | `POST /api/buy-pass` | Purchases 24h pass using ERC-3009 authorization signature. |
| 3 | `POST /api/lives/refill` | Mid-game lives refill (0.05 cUSD) using ERC-3009 signature. |
| 4 | `POST /api/game/end` | Server validates score and records completion. Returns `verified` and `score`. |
| 5 | `POST /api/prize/claim` | *Disabled*. Returns `403 Forbidden` (all prize payouts are disabled). |
