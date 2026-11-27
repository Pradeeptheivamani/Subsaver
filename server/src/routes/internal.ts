import { Router, type Request, type Response } from 'express';
import { timingSafeEqual } from 'crypto';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { runReminderJob } from '../jobs/reminderJob.js';

export const internalRouter = Router();

// Rate limit: 20 calls per minute for the cron endpoint
const cronRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests to cron endpoint' },
  skip: () => process.env.NODE_ENV === 'test',
});

/**
 * Timing-safe comparison to protect against timing attacks on the secret.
 */
function isValidCronSecret(provided: string): boolean {
  const expected = env.CRON_SECRET;
  if (!expected || !provided) return false;
  try {
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    // Buffers must be same length for timingSafeEqual
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * POST /api/internal/send-reminders
 * Runs the reminder job. Must include x-cron-secret header.
 * Returns counts only — never subscription data or emails.
 */
internalRouter.post(
  '/send-reminders',
  cronRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    const providedSecret = req.headers['x-cron-secret'];
    if (typeof providedSecret !== 'string' || !isValidCronSecret(providedSecret)) {
      res.status(401).json({ error: 'Unauthorized: invalid or missing x-cron-secret' });
      return;
    }

    try {
      const dryRun = req.query.dry === '1' || req.query.dry === 'true';
      const result = await runReminderJob({ dryRun });

      res.status(200).json({
        ok: true,
        today: result.today,
        usersChecked: result.usersChecked,
        usersSkipped: result.usersSkipped,
        emailsSent: result.emailsSent,
        emailsFailed: result.emailsFailed,
        dryRun: result.dryRun,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      res.status(500).json({ error: `Reminder job failed: ${message}` });
    }
  },
);

