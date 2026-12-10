import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import videoRoutes from './routes/videoRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import channelRoutes from './routes/channelRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import playlistRoutes from './routes/playlistRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be configured in production');
}

if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_URL) {
  throw new Error('CLIENT_URL must be configured in production');
}

if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.S3_BUCKET || !process.env.S3_PUBLIC_URL)
) {
  throw new Error('S3_BUCKET and S3_PUBLIC_URL must be configured in production');
}

const app = express();
const allowedOrigins = new Set([
  'http://localhost:5173',
  'https://my-tube-two-xi.vercel.app',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

app.disable('x-powered-by');
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: '10mb' }));
app.use((req, res, next) => {
  if (
    req.is('application/json') &&
    req.body !== undefined &&
    (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
  ) {
    return res.status(400).json({ message: 'Request body must be a JSON object' });
  }
  return next();
});

const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

app.use('/api/videos', videoRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/channels', channelRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/playlists', playlistRoutes);

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'unavailable',
    database: connected ? 'connected' : 'disconnected',
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API endpoint not found' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error('Request failed:', error);
  const status = error.code === 'LIMIT_FILE_SIZE' || error.type === 'entity.too.large'
    ? 413
    : error.status || error.statusCode || 500;
  const message = status === 413
    ? 'Request payload exceeds the allowed size'
    : status < 500
      ? error.message
      : 'Internal server error';

  return res.status(status).json({ message });
});

export default app;
