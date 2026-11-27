import type { Types } from 'mongoose';
import { User } from '../models/User.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { SubscriptionEmailLog } from '../models/SubscriptionEmailLog.js';
import { todayIST, getNextRenewalOnOrAfter, daysBetween } from '../utils/dateUtils.js';
import { sendMail } from '../utils/mailer.js';
import { buildSubscriptionAddedEmail } from './subscriptionAddedTemplate.js';
import type { ISubscription } from '../models/Subscription.js';

interface MongoError extends Error {
  code?: number;
}

/**
 * Handles the post-create notification email for a newly added subscription.
 *
 * Rules:
 * - Single create only (never bulk or edit).
 * - Send only if user has emailRemindersEnabled.
 * - Max 10 added-emails per hour per user; silently skip over the cap.
 * - One added-email per subscriptionId per user, ever (enforced by SubscriptionEmailLog unique index).
 * - If renewal date is within reminderLeadDays, state "renews in N days" and write ReminderLog row.
 * - Fire-and-forget: never fail or delay the create response.
 */
export async function handleSubscriptionAdded(
  userId: string | Types.ObjectId,
  sub: ISubscription,
  now?: Date,
): Promise<void> {
  const user = await User.findById(userId);
  if (!user || !user.emailRemindersEnabled) {
    return;
  }

  const userObjectId = user._id;

  // Rate cap: 10 added-emails per hour per user
  const currentTime = now ?? new Date();
  const oneHourAgo = new Date(currentTime.getTime() - 60 * 60 * 1000);
  const countInPastHour = await SubscriptionEmailLog.countDocuments({
    userId: userObjectId,
    sentAt: { $gte: oneHourAgo },
  });

  if (countInPastHour >= 10) {
    return;
  }

  // Idempotency: one added-email ever per subscriptionId
  try {
    await SubscriptionEmailLog.create({
      userId: userObjectId,
      subscriptionId: sub.id,
      sentAt: currentTime,
    });
  } catch (err: unknown) {
    const mongoErr = err as MongoError;
    if (mongoErr.code === 11000) {
      // Already sent an added-email for this subscription ID — skip
      return;
    }
    throw err;
  }

  // Calculate charge date
  const today = todayIST(now);
  let chargeDate: string;
  let isTrial = false;

  if (sub.isFreeTrial && sub.trialEndDate) {
    chargeDate = sub.trialEndDate;
    isTrial = true;
  } else {
    chargeDate = getNextRenewalOnOrAfter(sub.nextRenewal, sub.billingCycle, today);
  }

  const leadDays = user.reminderLeadDays ?? 2;
  const daysAway = daysBetween(today, chargeDate);
  const isWithinLeadWindow = daysAway >= 0 && daysAway <= leadDays;

  // If renewal is within lead window, write ReminderLog row so reminderJob does not double-send
  if (isWithinLeadWindow) {
    try {
      await ReminderLog.create({
        userId: userObjectId,
        subscriptionId: sub.id,
        renewalDate: chargeDate,
        sentAt: currentTime,
      });
    } catch (err: unknown) {
      const mongoErr = err as MongoError;
      if (mongoErr.code !== 11000) {
        // Safe to ignore duplicate or log error
      }
    }
  }

  // Build and send email
  const email = buildSubscriptionAddedEmail({
    userName: user.name,
    userId: userObjectId.toString(),
    sub,
    chargeDate,
    isTrial,
    daysAway,
    isWithinLeadWindow,
    leadDays,
  });

  await sendMail({
    to: user.email,
    subject: email.subject,
    text: email.text,
    html: email.html,
  });
}

