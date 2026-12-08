/* ===========================
   Laali Backend Microservice (Railway Deployment)
   Node.js / Express + Clerk Token Verification
   =========================== */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClerkClient } from '@clerk/backend';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;

app.use(cors());
app.use(express.json());

if (!CLERK_SECRET_KEY) {
  // Previously this fell back to a mock user and accepted any bearer token.
  console.error('CLERK_SECRET_KEY is not set; refusing to start.');
  process.exit(1);
}
const clerkClient = createClerkClient({ secretKey: CLERK_SECRET_KEY });

// Middleware to verify Clerk authentication token
async function verifyAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const verifiedToken = await clerkClient.verifyToken(token);
    req.userId = verifiedToken.sub;
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
}

// Healthcheck route
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'laali-backend', timestamp: new Date().toISOString() });
});

// Protected route example
app.get('/api/user/insights', verifyAuth, (req, res) => {
  res.json({
    userId: req.userId,
    message: 'Authenticated backend service response from Railway',
    stats: {
      status: 'active',
      syncEnabled: true,
    },
  });
});

app.listen(PORT, () => {
  console.log(`Laali Backend Service running on port ${PORT}`);
});
