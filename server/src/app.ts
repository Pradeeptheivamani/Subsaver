import express, { type Express, type Request, type Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { subscriptionsRouter } from './routes/subscriptions.js';
import { accountRouter } from './routes/account.js';
import { healthRouter } from './routes/health.js';
import { notificationsRouter, emailUnsubscribeRouter } from './routes/notifications.js';
import { internalRouter } from './routes/internal.js';
import { catalogRouter } from './routes/catalog.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp(): Express {
  const app = express();

  // Security headers
  app.use(helmet());

  // CORS configuration
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  // Body parser with 100kb limit
  app.use(express.json({ limit: '100kb' }));

  // Cookie parser for JWT in httpOnly cookies
  app.use(cookieParser());

  // API Routes
  app.use('/api/auth', authRouter);
  app.use('/api/subscriptions', subscriptionsRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/health', healthRouter);
  app.use('/api/settings/notifications', notificationsRouter);
  app.use('/api/email', emailUnsubscribeRouter);
  app.use('/api/internal', internalRouter);
  app.use('/api/catalog', catalogRouter);

  // 404 handler for undefined API routes
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  // Central error handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
