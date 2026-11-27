import type { ReminderLeadDays, Subscription } from '../types';
import { formatINR } from './formatCurrency';

/**
 * Escapes special characters for RFC 5545 text values:
 * backslash (\), semicolon (;), comma (,), and newline (\n).
 */
export function escapeIcsText(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n/g, '\\n')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\n');
}

/**
 * Folds a single iCalendar line at 75 UTF-8 octets without splitting
 * multi-byte characters or escape sequences (e.g. \, \; \\ \n).
 * Continuation lines start with a single space.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) {
    return line;
  }

  // Tokenize into atomic units: escape sequences, surrogate pairs, or single characters
  const tokens: string[] = [];
  const chars = Array.from(line);
  let i = 0;
  while (i < chars.length) {
    if (chars[i] === '\\' && i + 1 < chars.length) {
      const next = chars[i + 1];
      if (next === '\\' || next === ',' || next === ';' || next === 'n' || next === 'N') {
        tokens.push(chars[i] + next);
        i += 2;
        continue;
      }
    }
    tokens.push(chars[i]);
    i++;
  }

  const lines: string[] = [];
  let currentLine = '';
  let currentBytes = 0;
  let maxBytes = 75; // First line max 75 octets

  for (const token of tokens) {
    const tokenBytes = encoder.encode(token).length;
    if (currentBytes + tokenBytes > maxBytes && currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = ' ' + token; // Continuation line prefixed with space
      currentBytes = 1 + tokenBytes;
      maxBytes = 75; // Subsequent lines also 75 octets total (including leading space)
    } else {
      currentLine += token;
      currentBytes += tokenBytes;
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines.join('\r\n');
}

/** Generate a UTC DTSTAMP string like "20261030T123456Z". */
export function formatUtcDtstamp(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

/**
 * Shared buildEvent function for single and bulk .ics export.
 * Follows RFC 5545 rules: CRLF endings, stable UID, DTSTAMP, date-only DTSTART, VALARM.
 */
export function buildEvent(
  sub: Subscription,
  renewalDateStr: string,
  leadDays: ReminderLeadDays = 1,
  dtstamp?: string,
): string {
  // Date in YYYYMMDD format without dashes
  const dateFormatted = renewalDateStr.replace(/-/g, '');
  const stamp = dtstamp ?? formatUtcDtstamp();
  const uid = `${sub.id}-${renewalDateStr}@subsaver`;

  const summary = escapeIcsText(`${sub.name} Renewal: ${formatINR(sub.amount)}`);

  let desc = `Subscription: ${sub.name}\\nAmount: ${formatINR(sub.amount)}/${sub.billingCycle}\\nPayment Method: ${sub.paymentMethod}\\nCategory: ${sub.category}`;
  if (sub.isFreeTrial && sub.trialEndDate) {
    desc += `\\nTrial Ending: ${sub.trialEndDate}`;
    if (sub.conversionAmount > 0) {
      desc += ` (Converts to ${formatINR(sub.conversionAmount)})`;
    }
  }
  if (sub.notes) {
    desc += `\\nNotes: ${escapeIcsText(sub.notes)}`;
  }
  if (sub.paymentMethod === 'UPI AutoPay') {
    desc += `\\nTip: To cancel\\, revoke mandate in your UPI app's AutoPay section.`;
  }

  const rawLines = [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dateFormatted}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Renewal reminder',
    `TRIGGER:-P${leadDays}D`,
    'END:VALARM',
    'END:VEVENT',
  ];

  return rawLines.map(foldIcsLine).join('\r\n');
}

/** Wrap events into a full RFC 5545 VCALENDAR string with CRLF line endings. */
export function generateIcs(events: string[]): string {
  const headerLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SubSaver//SubSaver Subscription Tracker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ].map(foldIcsLine);

  const footerLines = ['END:VCALENDAR'].map(foldIcsLine);

  return [...headerLines, ...events, ...footerLines].join('\r\n') + '\r\n';
}

/** Trigger browser download for an .ics file. */
export function downloadIcsFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

