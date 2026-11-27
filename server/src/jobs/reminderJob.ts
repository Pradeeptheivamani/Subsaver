/**
 * Core reminder job: runReminderJob({ now?, dryRun? })
 *
 * Design guarantees:
 * - IST-only: "today" is always computed in Asia/Kolkata.
 * - Catch-up window: 0 <= daysUntilRenewal <= reminderLeadDays.
 * - Idempotent: ReminderLog with unique index (userId, subscriptionId, renewalDate).
 * - Retry on send failure: remove log rows so the next run retries.
 * - Per-user multi-subscription digest: one email, all matches.
 * - Proper user isolation: subscriptions are always filtered by userId.
 */

import type { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Subscription } from '../models/Subscription.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { todayIST, getNextRenewalOnOrAfter, daysBetween } from '../utils/dateUtils.js';
import { sendMail } from '../utils/mailer.js';
import { buildReminderEmail, type ReminderItem } from '../email/reminderTemplate.js';
import type { ISubscription } from '../models/Subscription.js';

export interface ReminderJobOptions {
  /** Override "now" (useful for deterministic testing and the CLI script). */
  now?: Date;
  /** If true, print what would be sent but do NOT send emails or write logs. */
  dryRun?: boolean;
}

export interface ReminderJobResult {
  today: string;
  usersChecked: number;
  usersSkipped: number;
  emailsSent: number;
  emailsFailed: number;
  dryRun: boolean;
}

interface MongoError extends Error {
  code?: number;
}

/**
 * Returns the charge date for a given subscription:
 * - For regular subscriptions: the next renewal date >= today.
 * - For free trials: the trialEndDate (first charge day) if it hasn't passed.
 */
function getChargeDate(
  sub: ISubscription,
  today: string,
): { chargeDate: string; isTrial: boolean } | null {
  if (sub.isFreeTrial && sub.trialEndDate) {
    // Only remind if the trial end is in the future or today (not already ended)
    if (sub.trialEndDate >= today) {
      return { chargeDate: sub.trialEndDate, isTrial: true };
    }
    return null;
  }

  const chargeDate = getNextRenewalOnOrAfter(sub.nextRenewal, sub.billingCycle, today);
  return { chargeDate, isTrial: false };
}

export async function runReminderJob(options: ReminderJobOptions = {}): Promise<ReminderJobResult> {
  const { now, dryRun = false } = options;
  const today = todayIST(now);

  const result: ReminderJobResult = {
    today,
    usersChecked: 0,
    usersSkipped: 0,
    emailsSent: 0,
    emailsFailed: 0,
    dryRun,
  };

  if (dryRun) {
    console.log(`[ReminderJob] DRY RUN — today (IST): ${today}`);
  }

  // Load all users with reminders enabled
  const users = await User.find({ emailRemindersEnabled: true }).select(
    '_id email name reminderLeadDays',
  );

  result.usersChecked = users.length;

  for (const user of users) {
    const userId = user._id as Types.ObjectId;
    const userIdStr = userId.toString();
    const leadDays = user.reminderLeadDays ?? 2;

    // Load all subscriptions for this user
    const subs = await Subscription.find({ userId });

    // Catch-up window: 0 <= daysUntilRenewal <= leadDays AND no ReminderLog row yet
    const matchedItems: ReminderItem[] = [];

    for (const sub of subs) {
      const chargeResult = getChargeDate(sub, today);
      if (!chargeResult) continue;

      const { chargeDate, isTrial } = chargeResult;
      const daysAway = daysBetween(today, chargeDate);

      // Check if within catch-up window: 0 <= daysAway <= leadDays
      if (daysAway >= 0 && daysAway <= leadDays) {
        // Check if already in ReminderLog for this renewal date
        const alreadyLogged = await ReminderLog.findOne({
          userId,
          subscriptionId: sub.id,
          renewalDate: chargeDate,
        });

        if (!alreadyLogged) {
          matchedItems.push({
            sub: {
              name: sub.name,
              amount: sub.amount,
              paymentMethod: sub.paymentMethod,
              isFreeTrial: sub.isFreeTrial,
              conversionAmount: sub.conversionAmount,
            },
            subscriptionId: sub.id,
            chargeDate,
            isTrial,
          });
        }
      }
    }

    if (matchedItems.length === 0) {
      result.usersSkipped++;
      continue;
    }

    if (dryRun) {
      const names = matchedItems.map(i => i.sub.name).join(', ');
      console.log(
        `[ReminderJob] DRY RUN — ${user.email}: would send ${matchedItems.length} item(s): ${names}`,
      );
      continue;
    }

    // ── Idempotency: insert log rows first for each matched item ──
    const insertedLogIds: Types.ObjectId[] = [];
    const itemsToSend: ReminderItem[] = [];

    for (const item of matchedItems) {
      try {
        const log = await ReminderLog.create({
          userId,
          subscriptionId: item.subscriptionId!,
          renewalDate: item.chargeDate,
        });
        insertedLogIds.push(log._id as Types.ObjectId);
        itemsToSend.push(item);
      } catch (err: unknown) {
        const mongoErr = err as MongoError;
        if (mongoErr.code === 11000) {
          // Already logged by another concurrent process / run — skip this item
          continue;
        }
        throw err;
      }
    }

    if (itemsToSend.length === 0) {
      result.usersSkipped++;
      continue;
    }

    // ── Build and send ONE digest email ──
    try {
      const { subject, text, html } = buildReminderEmail(user.name, userIdStr, itemsToSend);
      await sendMail({ to: user.email, subject, text, html });
      result.emailsSent++;
    } catch (sendErr) {
      result.emailsFailed++;
      // Remove inserted logs so the next run retries
      if (insertedLogIds.length > 0) {
        await ReminderLog.deleteMany({ _id: { $in: insertedLogIds } }).catch(() => undefined);
      }
      const errType = sendErr instanceof Error ? sendErr.name : 'UnknownError';
      console.error(`[ReminderJob] Failed to send email to user (${errType})`);
    }
  }

  return result;
}
