import { Router, type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { notificationSettingsSchema } from '../validation/notifications.js';
import { buildReminderEmail } from '../email/reminderTemplate.js';
import { sendMail } from '../utils/mailer.js';
import { verifyUnsubscribeToken } from '../utils/unsubscribeToken.js';
import { escapeHtml } from '../utils/dateUtils.js';

export const notificationsRouter = Router();
export const emailUnsubscribeRouter = Router();

// Rate limit for test email endpoint: 3 requests per hour per user
const testEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => req.user?.userId || req.ip || 'anonymous',
  message: { error: 'Too many test emails requested; try again in an hour' },
});

/**
 * GET /api/settings/notifications
 * Returns the authenticated user's notification preferences.
 */
notificationsRouter.get(
  '/',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await User.findById(req.user!.userId).select(
        'emailRemindersEnabled reminderLeadDays',
      );
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.status(200).json({
        emailRemindersEnabled: user.emailRemindersEnabled,
        reminderLeadDays: user.reminderLeadDays,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/settings/notifications
 * Update the authenticated user's notification preferences.
 */
notificationsRouter.put(
  '/',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = notificationSettingsSchema.parse(req.body);
      const user = await User.findByIdAndUpdate(
        req.user!.userId,
        {
          emailRemindersEnabled: validated.emailRemindersEnabled,
          reminderLeadDays: validated.reminderLeadDays,
        },
        { new: true, select: 'emailRemindersEnabled reminderLeadDays' },
      );

      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.status(200).json({
        emailRemindersEnabled: user.emailRemindersEnabled,
        reminderLeadDays: user.reminderLeadDays,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/settings/notifications/test
 * Send a sample reminder email to the authenticated user's own address.
 * Rate limited to 3 per hour.
 */
notificationsRouter.post(
  '/test',
  requireAuth,
  testEmailLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const user = await User.findById(userId).select('email name');
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      // Build a sample reminder with a fake subscription
      const sampleItems = [
        {
          sub: {
            name: 'Netflix (Sample)',
            amount: 649,
            paymentMethod: 'UPI AutoPay' as const,
            isFreeTrial: false,
            conversionAmount: 0,
          },
          chargeDate: new Date(Date.now() + 2 * 86_400_000)
            .toISOString()
            .slice(0, 10),
          isTrial: false,
        },
      ];

      const { subject, text, html } = buildReminderEmail(user.name, userId, sampleItems);
      const testSubject = `[Test] ${subject}`;

      await sendMail({ to: user.email, subject: testSubject, text, html });

      res.status(200).json({ message: `Test reminder sent to ${user.email}` });
    } catch (err) {
      next(err);
    }
  },
);

// ── Unsubscribe page (no auth required) ────────────────────────────────────

function successPage(userName: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>Unsubscribed — SubSaver</title>
  <style>
    body{margin:0;padding:0;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;
         display:flex;align-items:center;justify-content:center;min-height:100vh;}
    .card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:40px 48px;
          max-width:480px;text-align:center;}
    h1{margin:0;font-size:24px;color:#0f172a;}
    p{color:#64748b;font-size:15px;line-height:1.6;}
  </style>
</head>
<body>
  <div class="card">
    <p style="font-size:48px;margin:0 0 16px;">✅</p>
    <h1>You've been unsubscribed</h1>
    <p>Hi ${escapeHtml(userName)}, email reminders have been turned off for your SubSaver account.<br/>
       You can re-enable them anytime in the app settings.</p>
  </div>
</body>
</html>`;
}

function errorPage(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>Error — SubSaver</title>
  <style>
    body{margin:0;padding:0;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;
         display:flex;align-items:center;justify-content:center;min-height:100vh;}
    .card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:40px 48px;
          max-width:480px;text-align:center;}
    h1{margin:0;font-size:24px;color:#0f172a;}
    p{color:#64748b;font-size:15px;line-height:1.6;}
  </style>
</head>
<body>
  <div class="card">
    <p style="font-size:48px;margin:0 0 16px;">❌</p>
    <h1>Invalid or expired link</h1>
    <p>This unsubscribe link is no longer valid. Please use the Settings page in the app
       to manage your notification preferences.</p>
  </div>
</body>
</html>`;
}

/**
 * GET /api/email/unsubscribe?token=...
 * One-click unsubscribe. No authentication required.
 * Returns a small HTML page (200 for success, 400 for bad token).
 */
emailUnsubscribeRouter.get(
  '/unsubscribe',
  async (req: Request, res: Response): Promise<void> => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';

    if (!token) {
      res.status(400).type('html').send(errorPage());
      return;
    }

    try {
      const userId = verifyUnsubscribeToken(token);
      const user = await User.findByIdAndUpdate(
        userId,
        { emailRemindersEnabled: false },
        { new: true, select: 'name' },
      );

      if (!user) {
        res.status(400).type('html').send(errorPage());
        return;
      }

      res.status(200).type('html').send(successPage(user.name));
    } catch {
      res.status(400).type('html').send(errorPage());
    }
  },
);

