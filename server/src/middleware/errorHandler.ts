import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';

interface MongoError extends Error {
  code?: number;
  keyPattern?: Record<string, number>;
}

export function errorHandler(
  err: Error | MongoError | ZodError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    res.status(400).json({
      error: 'Validation error',
      details: formattedErrors,
    });
    return;
  }

  // Handle MongoDB duplicate key error (code 11000)
  if ('code' in err && err.code === 11000) {
    res.status(409).json({
      error: 'Conflict: Record with this unique identifier already exists',
    });
    return;
  }

  // Generic internal server error: never leak stack traces in production
  if (env.NODE_ENV !== 'production' && env.NODE_ENV !== 'test') {
    console.error('Unhandled Server Error:', err);
  }

  const message = env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error';

  res.status(500).json({ error: message });
}

