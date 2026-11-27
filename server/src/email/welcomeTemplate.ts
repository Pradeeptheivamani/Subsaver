import { escapeHtml } from '../utils/dateUtils.js';
import { env } from '../config/env.js';
import { sendMail } from '../utils/mailer.js';
import type { EmailContent } from './reminderTemplate.js';

/**
 * Builds the welcome email for a new user.
 * HTML-escapes userName to prevent injection.
 */
export function buildWelcomeEmail(userName: string): EmailContent {
  const safeName = escapeHtml(userName);
  const appUrl = env.APP_URL;

  const subject = 'Welcome to SubSaver!';

  const textLines = [
    `Hi ${userName},`,
    '',
    'Welcome to SubSaver! Here is how it works:',
    '1. Add your subscriptions and recurring payments.',
    '2. We will email you before each renewal so you are never surprised.',
    '3. Track your cash flow, optimize plans, and stay in control of your subscriptions.',
    '',
    `Open the app: ${appUrl}`,
    '',
    '— SubSaver',
  ];

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Welcome to SubSaver</title>
</head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;margin:0;padding:24px;background-color:#f8fafc;color:#1e293b;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px;background:#0f172a;color:#ffffff;">
        <h1 style="margin:0;font-size:22px;font-weight:800;letter-spacing:-0.5px;">Welcome to SubSaver</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:32px;">
        <p style="margin:0 0 16px 0;font-size:16px;line-height:24px;">Hi <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 20px 0;font-size:15px;line-height:22px;color:#475569;">
          Welcome aboard! Here is how SubSaver helps you save money and avoid unwanted charges:
        </p>
        <ol style="margin:0 0 24px 0;padding-left:20px;font-size:14px;line-height:22px;color:#334155;">
          <li style="margin-bottom:8px;">Add your subscriptions and recurring payments.</li>
          <li style="margin-bottom:8px;">We will email you before each renewal so you are never surprised.</li>
          <li style="margin-bottom:8px;">Track your cash flow, optimize plans, and stay in control of your subscriptions.</li>
        </ol>
        <div style="margin:28px 0 20px 0;">
          <a href="${appUrl}" style="background-color:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;font-size:14px;display:inline-block;">Open SubSaver App</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        SubSaver &mdash; Intelligent Subscription &amp; AutoPay Radar
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    text: textLines.join('\n'),
    html,
  };
}

/**
 * Sends a welcome email to the newly registered user.
 * Must be called in a fire-and-forget pattern.
 */
export async function sendWelcomeEmail(userName: string, toEmail: string): Promise<void> {
  const { subject, text, html } = buildWelcomeEmail(userName);
  await sendMail({ to: toEmail, subject, text, html });
}

