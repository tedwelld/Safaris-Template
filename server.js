import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { registerBokun } from './bokun-server.js';
import { applyBookingEnvFile } from './load-booking-env.js';
import { applyBookingEnvFile } from './load-booking-env.js';

// The shared Downloads env file is the local source. Vercel uses its own environment when that file is absent.
applyBookingEnvFile();
if (existsSync('.env')) loadEnvFile('.env');

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
registerBokun(app);

app.post('/api/lead', (req, res) => {
  const { name, email, tripInterest, message } = req.body || {};

  if (!name || !email || !tripInterest || !message) {
    return res.status(400).json({ message: 'Please complete all fields before submitting.' });
  }

  console.log('New safari lead received:', { name, email, tripInterest, message });
  return res.status(200).json({
    message: 'Lead captured successfully.',
    redirect: 'mailto',
  });
});

app.post('/api/paypal/create-order', async (req, res) => {
  const { itemName, total, currency } = req.body || {};

  if (!itemName || !total || !currency) {
    return res.status(400).json({ message: 'Missing PayPal checkout data.' });
  }

  const mockApprovalUrl = `https://www.paypal.com/checkoutnow?token=mock-${Date.now()}`;

  return res.status(200).json({
    message: 'PayPal order created successfully.',
    approvalUrl: mockApprovalUrl,
    orderId: `mock-order-${Date.now()}`,
  });
});

export default app;

// Vercel invokes the exported app. Local development starts the listener.
if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`God Loves You Enterprises backend running on http://localhost:${port}`);
  });
}
