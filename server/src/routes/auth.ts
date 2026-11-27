import { Router, type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { signupSchema, loginSchema } from '../validation/auth.js';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { env, getJwtSecret } from '../config/env.js';
import { sendWelcomeEmail } from '../email/welcomeTemplate.js';

export const authRouter = Router();

const COOKIE_NAME = 'subsaver_token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function setAuthCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  });
}

function clearAuthCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
}

/**
 * POST /api/auth/signup
 */
authRouter.post(
  '/signup',
  authRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = signupSchema.parse(req.body);

      // Check if user already exists
      const existing = await User.findOne({ email: validated.email });
      if (existing) {
        res.status(409).json({ error: 'Email already registered' });
        return;
      }

      // Hash password with bcrypt (cost 12)
      const passwordHash = await bcrypt.hash(validated.password, 12);

      const user = await User.create({
        email: validated.email,
        passwordHash,
        name: validated.name,
      });

      // Generate JWT
      const secret = getJwtSecret();
      const token = jwt.sign(
        { userId: user._id.toString(), email: user.email },
        secret,
        { expiresIn: '7d' },
      );

      setAuthCookie(res, token);

      res.status(201).json({
        user: {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          createdAt: user.createdAt,
        },
      });

      // Fire-and-forget welcome email (failure must NEVER delay or fail signup)
      sendWelcomeEmail(user.name, user.email).catch((err: unknown) => {
        const errType = err instanceof Error ? err.name : 'UnknownError';
        console.error(`[WelcomeEmail] Failed to send welcome email (${errType})`);
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/auth/login
 */
authRouter.post(
  '/login',
  authRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = loginSchema.parse(req.body);

      const user = await User.findOne({ email: validated.email });
      if (!user) {
        // Generic error: same for unknown email and wrong password
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const isMatch = await bcrypt.compare(validated.password, user.passwordHash);
      if (!isMatch) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const secret = getJwtSecret();
      const token = jwt.sign(
        { userId: user._id.toString(), email: user.email },
        secret,
        { expiresIn: '7d' },
      );

      setAuthCookie(res, token);

      res.status(200).json({
        user: {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          createdAt: user.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/auth/logout
 */
authRouter.post('/logout', (_req: Request, res: Response): void => {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Logged out successfully' });
});

/**
 * GET /api/auth/me
 */
authRouter.get(
  '/me',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await User.findById(req.user!.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.status(200).json({
        user: {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          createdAt: user.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

