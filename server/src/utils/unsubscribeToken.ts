import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env.js';

const UNSUBSCRIBE_PURPOSE = 'email-unsubscribe';
// 1 year expiry: unsubscribe links should remain valid a long time
const UNSUBSCRIBE_EXPIRY = '365d';

export interface UnsubscribeTokenPayload {
  userId: string;
  purpose: string;
}

/**
 * Generate a signed JWT token for one-click unsubscribe.
 * Signed with the same JWT_SECRET so we don't need a separate key.
 */
export function generateUnsubscribeToken(userId: string): string {
  const secret = getJwtSecret();
  return jwt.sign({ userId, purpose: UNSUBSCRIBE_PURPOSE }, secret, {
    expiresIn: UNSUBSCRIBE_EXPIRY,
  });
}

/**
 * Verify and decode an unsubscribe token.
 * Returns the userId if valid, throws on invalid/expired/tampered.
 */
export function verifyUnsubscribeToken(token: string): string {
  const secret = getJwtSecret();
  const decoded = jwt.verify(token, secret) as jwt.JwtPayload & UnsubscribeTokenPayload;

  if (decoded.purpose !== UNSUBSCRIBE_PURPOSE) {
    throw new Error('Token purpose mismatch');
  }
  if (!decoded.userId) {
    throw new Error('Token missing userId');
  }

  return decoded.userId;
}

