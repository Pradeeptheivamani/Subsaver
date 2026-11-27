/**
 * Dev CLI script: run the reminder job for a specific date.
 *
 * Usage (from server/ directory):
 *   npm run reminders:run -- --date=2026-11-20 --dry-run
 *   npm run reminders:run -- --date=2026-11-20
 *
 * Safety: refuses to run in NODE_ENV=production.
 */

import { connectDB, disconnectDB } from '../db/connect.js';
import { runReminderJob } from '../jobs/reminderJob.js';

function parseArgs(): { date?: string; dryRun: boolean } {
  const args = process.argv.slice(2);
  let date: string | undefined;
  let dryRun = false;

  for (const arg of args) {
    if (arg.startsWith('--date=')) {
      date = arg.slice('--date='.length);
    } else if (arg === '--dry-run') {
      dryRun = true;
    }
  }

  return { date, dryRun };
}

async function main(): Promise<void> {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  if (nodeEnv === 'production') {
    console.error('[Error] This dev script is not allowed to run in production.');
    process.exit(1);
  }

  const { date, dryRun } = parseArgs();

  let now: Date | undefined;
  if (date) {
    // Parse the date string as noon IST (UTC+5:30 = offset 330 minutes)
    // Provide a Date object that, when interpreted in IST, gives the requested date.
    const [year, month, day] = date.split('-').map(Number);
    // noon IST = 06:30 UTC
    now = new Date(Date.UTC(year, month - 1, day, 6, 30, 0));
    console.log(`[Reminders] Using override date: ${date} (noon IST → ${now.toISOString()} UTC)`);
  }

  if (dryRun) {
    console.log('[Reminders] Mode: DRY RUN (no emails will be sent, no DB writes)');
  } else {
    console.log('[Reminders] Mode: LIVE (emails will be sent if SMTP is configured)');
  }

  await connectDB();
  console.log('[Reminders] Connected to MongoDB');

  const result = await runReminderJob({ now, dryRun });

  console.log('\n[Reminders] Job complete:');
  console.log(`  Today (IST):    ${result.today}`);
  console.log(`  Users checked:  ${result.usersChecked}`);
  console.log(`  Users skipped:  ${result.usersSkipped}`);
  console.log(`  Emails sent:    ${result.emailsSent}`);
  console.log(`  Emails failed:  ${result.emailsFailed}`);
  console.log(`  Dry run:        ${result.dryRun}`);

  await disconnectDB();
  process.exit(0);
}

main().catch(err => {
  console.error('[Reminders] Unhandled error:', err instanceof Error ? err.message : err);
  process.exit(1);
});

