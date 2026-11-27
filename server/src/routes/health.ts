import { Router, type Request, type Response } from 'express';

export const healthRouter = Router();

/**
 * GET /api/health
 * Public health-check endpoint.
 */
healthRouter.get('/', (_req: Request, res: Response): void => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

