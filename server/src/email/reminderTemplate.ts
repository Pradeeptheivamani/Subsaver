import { escapeHtml, formatDateIndian, formatINR } from '../utils/dateUtils.js';
import { env } from '../config/env.js';
import { generateUnsubscribeToken } from '../utils/unsubscribeToken.js';
import type { ISubscription } from '../models/Subscription.js';

export interface ReminderItem {
  sub: Pick<
    ISubscription,
    'name' | 'amount' | 'paymentMethod' | 'isFreeTrial' | 'conversionAmount'
  >;
  subscriptionId?: string;
  /** YYYY-MM-DD — the date the charge will occur */
  chargeDate: string;
  isTrial: boolean;
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

/**
 * Build a renewal reminder digest email for one user.
 *
 * All user-supplied values (subscription name, user name) are HTML-escaped
 * in the HTML body to prevent injection.
 */
export function buildReminderEmail(
  userName: string,
  userId: string,
  items: ReminderItem[],
): EmailContent {
  const appUrl = env.APP_URL;
  const apiUrl = env.API_URL;

  const unsubscribeToken = generateUnsubscribeToken(userId);
  const unsubscribeUrl = `${apiUrl}/api/email/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;

  // ── Plain text ──────────────────────────────────────────────────────────
  const lines: string[] = [
    `Hi ${userName},`,
    '',
    `Here are your upcoming subscription renewals / trial endings:`,
    '',
  ];

  for (const item of items) {
    const dateLabel = formatDateIndian(item.chargeDate);
    const amount = item.isTrial
      ? formatINR(item.sub.conversionAmount > 0 ? item.sub.conversionAmount : item.sub.amount)
      : formatINR(item.sub.amount);

    if (item.isTrial) {
      lines.push(`• ${item.sub.name} — Free trial ends, you will be charged ${amount} on ${dateLabel}`);
    } else {
      lines.push(`• ${item.sub.name} — ${amount} due on ${dateLabel} via ${item.sub.paymentMethod}`);
    }

    if (item.sub.paymentMethod === 'UPI AutoPay') {
      lines.push(
        `  ⚠ UPI AutoPay is active. Check your AutoPay mandate to avoid unexpected debits.`,
      );
    }
  }

  lines.push('');
  lines.push(`Open the app: ${appUrl}`);
  lines.push('');
  lines.push(`To stop these reminders: ${unsubscribeUrl}`);
  lines.push('');
  lines.push('— SubSaver');

  const text = lines.join('\n');

  // ── HTML ─────────────────────────────────────────────────────────────────
  const safeUserName = escapeHtml(userName);

  const itemsHtml = items
    .map(item => {
      const safeName = escapeHtml(item.sub.name);
      const dateLabel = escapeHtml(formatDateIndian(item.chargeDate));
      const amount = item.isTrial
        ? formatINR(item.sub.conversionAmount > 0 ? item.sub.conversionAmount : item.sub.amount)
        : formatINR(item.sub.amount);
      const safeAmount = escapeHtml(amount);
      const safeMethod = escapeHtml(item.sub.paymentMethod);

      let description: string;
      if (item.isTrial) {
        description = `Free trial ends &mdash; you will be charged <strong>${safeAmount}</strong> on ${dateLabel}`;
      } else {
        description = `<strong>${safeAmount}</strong> due on ${dateLabel} via ${safeMethod}`;
      }

      const upiWarning =
        item.sub.paymentMethod === 'UPI AutoPay'
          ? `<p style="margin:4px 0 0 0;font-size:13px;color:#b45309;">
              ⚠ UPI AutoPay is active. Check your AutoPay mandate to avoid unexpected debits.
             </p>`
          : '';

      return `
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;">
            <p style="margin:0;font-size:15px;font-weight:600;color:#0f172a;">${safeName}</p>
            <p style="margin:4px 0 0 0;font-size:13px;color:#475569;">${description}</p>
            ${upiWarning}
          </td>
        </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SubSaver Renewal Reminder</title>
</head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0"
          style="background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;max-width:560px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:#0f172a;padding:24px 32px;">
              <p style="margin:0;font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">
                SubSaver
              </p>
              <p style="margin:4px 0 0 0;font-size:13px;color:#94a3b8;">Subscription Renewal Reminder</p>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:24px 32px 8px;">
              <p style="margin:0;font-size:16px;color:#334155;">
                Hi <strong>${safeUserName}</strong>,
              </p>
              <p style="margin:8px 0 0 0;font-size:14px;color:#64748b;">
                Here are your upcoming subscription renewals and trial endings:
              </p>
            </td>
          </tr>

          <!-- Items table -->
          <tr>
            <td style="padding:8px 32px 24px;">
              <table width="100%" cellpadding="0" cellspacing="0"
                style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
                ${itemsHtml}
              </table>
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding:0 32px 24px;" align="center">
              <a href="${escapeHtml(appUrl)}"
                style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;
                       font-size:14px;font-weight:600;padding:12px 28px;border-radius:10px;">
                Open SubSaver
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:16px 32px;border-top:1px solid #e2e8f0;background:#f8fafc;">
              <p style="margin:0;font-size:12px;color:#94a3b8;text-align:center;">
                You are receiving this because you enabled renewal reminders in SubSaver.<br/>
                <a href="${escapeHtml(unsubscribeUrl)}"
                  style="color:#6366f1;text-decoration:underline;">Unsubscribe from reminders</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const count = items.length;
  const subject =
    count === 1
      ? `Reminder: ${items[0].sub.name} renews soon`
      : `Reminder: ${count} subscriptions renewing soon`;

  return { subject, text, html };
}

