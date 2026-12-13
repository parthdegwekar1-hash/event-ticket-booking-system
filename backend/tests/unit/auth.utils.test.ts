import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
  verifyAuthToken,
  generateBookingReference,
  calculateTotalAmount,
} from '../../src/utils/auth.js';

describe('Auth and booking helpers', () => {
  it('hashes and verifies passwords securely', async () => {
    const hash = await hashPassword('MySecret123!');
    expect(hash).not.toBe('MySecret123!');
    await expect(verifyPassword('MySecret123!', hash)).resolves.toBe(true);
    await expect(verifyPassword('WrongPass', hash)).resolves.toBe(false);
  });

  it('signs and verifies JWT payloads', () => {
    const token = signAuthToken(
      { userId: 7, email: 'user@example.com', role: 'user' },
      'unit-test-secret-key-at-least-32-chars',
      '1h',
    );
    const decoded = verifyAuthToken(token, 'unit-test-secret-key-at-least-32-chars');

    expect(decoded).toEqual({
      userId: 7,
      email: 'user@example.com',
      role: 'user',
    });
  });

  it('throws on invalid JWT token', () => {
    expect(() => verifyAuthToken('invalid.token.here', 'secret')).toThrow();
  });

  it('generates unique booking references with BKG- prefix', () => {
    const ref1 = generateBookingReference();
    const ref2 = generateBookingReference();

    expect(ref1).toMatch(/^BKG-[A-Z0-9]{8}$/);
    expect(ref2).toMatch(/^BKG-[A-Z0-9]{8}$/);
    expect(ref1).not.toBe(ref2);
  });

  it('calculates total amount rounded to 2 decimal places', () => {
    expect(calculateTotalAmount(19.99, 3)).toBe(59.97);
    expect(calculateTotalAmount(0, 5)).toBe(0);
  });
});
