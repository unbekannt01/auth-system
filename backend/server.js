/**
 * ENTERPRISE AUTHENTICATION & IDENTITY SYSTEM
 * Backend Server - Express.js + MongoDB
 */

// ============================================
// ENV CONFIG (MUST BE FIRST - BEFORE ALL OTHER IMPORTS)
// ============================================

import './config/env.js';  // Load environment variables FIRST

// ============================================
// IMPORTS
// ============================================

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';

// Routes
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import qrRoutes from './routes/qr.js';
import auditRoutes from './routes/audit.js';

// ============================================
// APP INIT
// ============================================

const app = express();
const PORT = process.env.PORT || 5000;

// ============================================
// DATABASE CONNECTION
// ============================================

mongoose
  .connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  })
  .then(() => console.log('[MongoDB] Connected successfully'))
  .catch((err) => {
    console.error('[MongoDB] Connection failed:', err.message);
    process.exit(1);
  });

// ============================================
// SECURITY MIDDLEWARE
// ============================================

app.use(helmet());

app.use(
  cors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      process.env.FRONTEND_URL,
    ],
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(process.env.SESSION_SECRET));

// ============================================
// RATE LIMITING
// ============================================

const generalLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    `${req.ip}-${req.body?.email || req.body?.username || ''}`,
});

app.use(generalLimiter);

// ============================================
// ROUTES
// ============================================

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/audit', auditRoutes);

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// ============================================
// ERROR HANDLING
// ============================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
  });
});

app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err);

  res.status(err.statusCode || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === 'production'
        ? 'Internal Server Error'
        : err.message,
  });
});

// ============================================
// SERVER START
// ============================================

const server = app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║   ENTERPRISE AUTH & IDENTITY SYSTEM                 ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(`║   Server   → http://localhost:${PORT}`.padEnd(56) + '║');
  console.log(`║   Env      → ${process.env.NODE_ENV}`.padEnd(56) + '║');
  console.log('║   Status   → Running                               ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log('');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down...');
  server.close(() => process.exit(0));
});

export default app;