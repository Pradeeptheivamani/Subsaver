import { escapeHtml, formatDateIndian, formatINR } from '../utils/dateUtils.js';
import { env } from '../config/env.js';
import { generateUnsubscribeToken } from '../utils/unsubscribeToken.js';
import type { EmailContent } from './reminderTemplate.js';
import type { ISubscription } from '../models/Subscription.js';

export interface SubscriptionAddedEmailOptions {
  userName: string;
  userId: string;
  sub: Pick<
    ISubscription,
    | 'name'
    | 'amount'
    | 'billingCycle'
    | 'paymentMethod'
    | 'isFreeTrial'
    | 'conversionAmount'
    | 'trialEndDate'
  >;
  chargeDate: string;
  isTrial: boolean;
  daysAway: number;
  isWithinLeadWindow: boolean;
  leadDays: number;
}

/**
 * Builds the subscription-added confirmation email.
 * HTML-escapes all user-supplied content.
 */
export function buildSubscriptionAddedEmail(
  options: SubscriptionAddedEmailOptions,
): EmailContent {
  const { userName, userId, sub, chargeDate, isTrial, daysAway, isWithinLeadWindow, leadDays } =
    options;

  const appUrl = env.APP_URL;
  const apiUrl = env.API_URL;
  const unsubscribeToken = generateUnsubscribeToken(userId);
  const unsubscribeUrl = `${apiUrl}/api/email/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;

  const safeUserName = escapeHtml(userName);
  const safeSubName = escapeHtml(sub.name);
  const safePaymentMethod = escapeHtml(sub.paymentMethod);
  const safeBillingCycle = escapeHtml(sub.billingCycle);

  const amountToFormat = isTrial && sub.conversionAmount > 0 ? sub.conversionAmount : sub.amount;
  const formattedAmount = formatINR(amountToFormat);
  const safeAmount = escapeHtml(formattedAmount);

  const formattedDate = formatDateIndian(chargeDate);
  const safeDate = escapeHtml(formattedDate);

  const subject = `Subscription Added: ${sub.name}`;

  // Reminder line
  let reminderLineText: string;
  let reminderLineHtml: string;

  if (isWithinLeadWindow) {
    const daysLabel = daysAway === 0 ? 'today' : daysAway === 1 ? 'in 1 day' : `in ${daysAway} days`;
    reminderLineText = `renews ${daysLabel}`;
    reminderLineHtml = `renews <strong>${escapeHtml(daysLabel)}</strong>`;
  } else {
    reminderLineText = `we will remind you ${leadDays} days before`;
    reminderLineHtml = `we will remind you <strong>${leadDays} days before</strong>`;
  }

  // Free trial notice
  let trialNoticeText = '';
  let trialNoticeHtml = '';
  if (isTrial) {
    trialNoticeText = ` (Trial end date ${formattedDate} is the first charge day)`;
    trialNoticeHtml = `
      <p style="margin:12px 0 0 0;padding:10px 14px;background:#fef3c7;border-left:4px solid #f59e0b;border-radius:6px;font-size:13px;color:#92400e;line-height:20px;">
        <strong>Free Trial:</strong> The trial end date (${safeDate}) is your first charge day.
      </p>
    `;
  }

  // Plain text version
  const textLines = [
    `Hi ${userName},`,
    '',
    `Your subscription has been added:`,
    `• Subscription: ${sub.name}`,
    `• Amount: ${formattedAmount} / ${sub.billingCycle}`,
    `• Next Charge Date: ${formattedDate}${trialNoticeText}`,
    `• Payment Method: ${sub.paymentMethod}`,
    `• Reminder: ${reminderLineText}`,
    '',
    `Open the app: ${appUrl}`,
    '',
    `To unsubscribe from renewal reminders: ${unsubscribeUrl}`,
    '',
    '— SubSaver',
  ];

  // HTML version
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Subscription Added</title>
</head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;margin:0;padding:24px;background-color:#f8fafc;color:#1e293b;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="padding:28px 32px;background:#0f172a;color:#ffffff;">
        <h1 style="margin:0;font-size:22px;font-weight:800;letter-spacing:-0.5px;">Subscription Confirmed</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:32px;">
        <p style="margin:0 0 20px 0;font-size:16px;line-height:24px;">Hi <strong>${safeUserName}</strong>,</p>
        <p style="margin:0 0 20px 0;font-size:15px;line-height:22px;color:#475569;">
          You have added <strong>${safeSubName}</strong> to SubSaver. Here are your subscription details:
        </p>

        <table width="100%" cellpadding="10" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;margin-bottom:20px;font-size:14px;">
          <tr>
            <td style="color:#64748b;width:40%;">Subscription</td>
            <td style="font-weight:700;color:#0f172a;">${safeSubName}</td>
          </tr>
          <tr>
            <td style="color:#64748b;">Amount &amp; Cycle</td>
            <td style="font-weight:700;color:#0f172a;">${safeAmount} / ${safeBillingCycle}</td>
          </tr>
          <tr>
            <td style="color:#64748b;">Next Charge Date</td>
            <td style="font-weight:700;color:#0f172a;">${safeDate}</td>
          </tr>
          <tr>
            <td style="color:#64748b;">Payment Method</td>
            <td style="font-weight:600;color:#0f172a;">${safePaymentMethod}</td>
          </tr>
          <tr>
            <td style="color:#64748b;">Reminder</td>
            <td style="color:#0f172a;">${reminderLineHtml}</td>
          </tr>
        </table>

        ${trialNoticeHtml}

        <div style="margin:28px 0 20px 0;">
          <a href="${appUrl}" style="background-color:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;font-size:14px;display:inline-block;">Open SubSaver</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        SubSaver &mdash; Intelligent Subscription &amp; AutoPay Radar<br>
        <a href="${unsubscribeUrl}" style="color:#64748b;text-decoration:underline;margin-top:4px;display:inline-block;">Unsubscribe from email reminders</a>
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

