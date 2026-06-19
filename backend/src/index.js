import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createRoutes } from './routes.js';
import { PaymentService } from './paymentService.js';
import { SessionStore } from './sessionStore.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  methods: ['GET', 'POST'],
  credentials: true,
}));
app.use(express.json());

const network = process.env.NETWORK || 'sepolia';
const paymentService = new PaymentService(network);
const sessionStore = new SessionStore();

app.use('/api', createRoutes(paymentService, sessionStore));

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🧠 Brain Rush backend running on port ${PORT}`);
    console.log(`📡 Network: ${network}`);
    console.log(`💰 Treasury: ${process.env.TREASURY_ADDRESS}`);
  });
}

export default app;
