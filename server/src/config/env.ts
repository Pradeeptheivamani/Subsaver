import dotenv from 'dotenv';
import path from 'path';

// Load server/.env file
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export interface EnvConfig {
  PORT: number;
  MONGODB_URI: string;
  JWT_SECRET: string;
  CLIENT_ORIGIN: string;
  NODE_ENV: string;
  // SMTP / email settings
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_SECURE: boolean;
  SMTP_USER: string;
  SMTP_PASS: string;
  MAIL_FROM: string;
  // Cron job auth & scheduling
  CRON_SECRET: string;
  ENABLE_CRON: boolean;
  // App URLs for email links
  APP_URL: string;
  API_URL: string;
  // Anthropic dynamic plan catalog lookup
  ANTHROPIC_API_KEY: string;
  LOOKUP_MODEL: string;
  LOOKUP_DAILY_CAP: number;
}

export const env: EnvConfig = {
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  NODE_ENV: process.env.NODE_ENV || 'development',
  // SMTP
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  MAIL_FROM: process.env.MAIL_FROM || '',
  // Cron
  CRON_SECRET: process.env.CRON_SECRET || '',
  ENABLE_CRON: process.env.ENABLE_CRON === 'true',
  // URLs
  APP_URL: process.env.APP_URL || 'http://localhost:5173',
  API_URL: process.env.API_URL || 'http://localhost:5000',
  // Anthropic dynamic lookup
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  LOOKUP_MODEL: process.env.LOOKUP_MODEL || 'claude-haiku-5-5',
  LOOKUP_DAILY_CAP: Number(process.env.LOOKUP_DAILY_CAP) || 200,
};

/**
 * Returns JWT secret securely, throwing if not configured.
 */
export function getJwtSecret(): string {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is missing. Please set it in server/.env');
  }
  return env.JWT_SECRET;
}
