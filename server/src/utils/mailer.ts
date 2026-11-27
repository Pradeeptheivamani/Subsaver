import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let _transporter: Transporter | null = null;

/**
 * Returns a lazily-created nodemailer Transporter.
 * Configuration is read from env — never hard-coded.
 * If SMTP_HOST is empty, we use a no-op stub so tests don't throw.
 */
export function getTransporter(): Transporter {
  if (_transporter) return _transporter;

  if (!env.SMTP_HOST) {
    // No SMTP configured: create a stub that records but does not send
    _transporter = nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
    });
    return _transporter;
  }

  _transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  return _transporter;
}

/**
 * Override the transporter (used in tests to inject a mock).
 */
export function setTransporter(t: Transporter): void {
  _transporter = t;
}

/**
 * Reset the cached transporter (used in tests).
 */
export function resetTransporter(): void {
  _transporter = null;
}

export interface MailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Send an email. Throws on failure.
 * Never logs the message body or credentials.
 */
export async function sendMail(opts: MailOptions): Promise<void> {
  const transport = getTransporter();
  await transport.sendMail({
    from: env.MAIL_FROM || '"SubSaver" <no-reply@subsaver.app>',
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
  });
}

