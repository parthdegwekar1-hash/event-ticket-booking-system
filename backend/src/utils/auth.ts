import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { AuthTokenPayload } from '../types/domain.js';

const BCRYPT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function signAuthToken(
  payload: AuthTokenPayload,
  secret: string,
  expiresIn: jwt.SignOptions['expiresIn'] = '24h',
): string {
  return jwt.sign(payload, secret, { expiresIn });
}

export function verifyAuthToken(token: string, secret: string): AuthTokenPayload {
  const decoded = jwt.verify(token, secret);
  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Invalid token payload');
  }

  const { userId, email, role } = decoded as Partial<AuthTokenPayload>;
  if (
    typeof userId !== 'number' ||
    typeof email !== 'string' ||
    (role !== 'user' && role !== 'admin')
  ) {
    throw new Error('Malformed token claims');
  }

  return { userId, email, role };
}

export function generateBookingReference(): string {
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `BKG-${suffix}`;
}

export function calculateTotalAmount(ticketPrice: number, quantity: number): number {
  return Math.round(ticketPrice * quantity * 100) / 100;
}
