import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env.js';
import { runReminderJob } from './reminderJob.js';

/**
 * Checks whether a given Date is at or after 09:00:00 in Asia/Kolkata timezone.
 */
export function isAfter9AMIST(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  }).formatToParts(now);

  const hour = Number(parts.find(p => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find(p => p.type === 'minute')?.value ?? 0);
  const second = Number(parts.find(p => p.type === 'second')?.value ?? 0);

  const seconds = hour * 3600 + minute * 60 + second;
  return seconds >= 9 * 3600;
}

/**
 * Initializes the node-cron scheduler inside the server process when ENABLE_CRON=true.
 *
 * Runs daily at 09:00 Asia/Kolkata.
 * Runs once at server startup if current IST time is after 09:00 (catch-up).
 * Logs one line per run with counts only.
 */
export function initScheduler(): ScheduledTask | null {
  if (!env.ENABLE_CRON) {
    return null;
  }

  const task = cron.schedule(
    '0 9 * * *',
    async () => {
      try {
        const res = await runReminderJob();
        console.log(
          `[ReminderJob] Run completed: usersChecked=${res.usersChecked} emailsSent=${res.emailsSent} emailsFailed=${res.emailsFailed} usersSkipped=${res.usersSkipped}`,
        );
      } catch (err: unknown) {
        const errType = err instanceof Error ? err.name : 'UnknownError';
        console.error(`[ReminderJob] Run failed (${errType})`);
      }
    },
    {
      timezone: 'Asia/Kolkata',
    },
  );

  console.log('[Scheduler] Automatic reminder cron scheduled for 09:00 Asia/Kolkata daily');

  // Catch-up: run once at startup if the current IST time is after 09:00
  if (isAfter9AMIST()) {
    console.log('[Scheduler] Current IST time is after 09:00 — running startup catch-up reminder job');
    runReminderJob()
      .then(res => {
        console.log(
          `[ReminderJob] Run completed: usersChecked=${res.usersChecked} emailsSent=${res.emailsSent} emailsFailed=${res.emailsFailed} usersSkipped=${res.usersSkipped}`,
        );
      })
      .catch((err: unknown) => {
        const errType = err instanceof Error ? err.name : 'UnknownError';
        console.error(`[ReminderJob] Run failed (${errType})`);
      });
  }

  return task;
}

