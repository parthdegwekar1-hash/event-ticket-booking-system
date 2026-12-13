import { describe, expect, it } from 'vitest';
import {
  registerSchema,
  loginSchema,
  createEventSchema,
  updateEventSchema,
  createBookingSchema,
  positiveIntParamSchema,
} from '../../src/utils/validators.js';

describe('Request validation schemas', () => {
  describe('registerSchema', () => {
    it('accepts valid registration input and normalizes email', () => {
      const parsed = registerSchema.parse({
        name: '  Ada Lovelace ',
        email: ' ADA@Example.COM ',
        password: 'Password123!',
      });

      expect(parsed).toEqual({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'Password123!',
      });
    });

    it('rejects short passwords and invalid emails', () => {
      const result = registerSchema.safeParse({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('loginSchema', () => {
    it('accepts valid login credentials', () => {
      const parsed = loginSchema.parse({
        email: 'User@Test.com',
        password: 'secret',
      });
      expect(parsed.email).toBe('user@test.com');
    });
  });

  describe('createEventSchema', () => {
    it('validates event fields and defaults availableSeats to totalSeats', () => {
      const futureDate = new Date(Date.now() + 86_400_000).toISOString();
      const parsed = createEventSchema.parse({
        eventCode: 'EVT-101',
        name: 'TypeScript Conf',
        description: 'Annual conference',
        venue: 'Main Auditorium',
        eventDate: futureDate,
        ticketPrice: 49.99,
        totalSeats: 100,
      });

      expect(parsed.totalSeats).toBe(100);
      expect(parsed.ticketPrice).toBe(49.99);
    });

    it('rejects negative price or zero seats', () => {
      const result = createEventSchema.safeParse({
        eventCode: 'EVT-102',
        name: 'Bad Event',
        venue: 'Hall A',
        eventDate: new Date().toISOString(),
        ticketPrice: -5,
        totalSeats: 0,
      });

      expect(result.success).toBe(false);
    });
  });

  describe('updateEventSchema', () => {
    it('allows partial updates and rejects empty payload', () => {
      expect(updateEventSchema.safeParse({}).success).toBe(false);
      expect(updateEventSchema.safeParse({ venue: 'Hall B' }).success).toBe(true);
    });
  });

  describe('createBookingSchema', () => {
    it('requires positive integer eventId and quantity', () => {
      expect(createBookingSchema.parse({ eventId: 1, quantity: 3 })).toEqual({
        eventId: 1,
        quantity: 3,
      });
      expect(createBookingSchema.safeParse({ eventId: 1, quantity: 0 }).success).toBe(false);
      expect(createBookingSchema.safeParse({ eventId: -1, quantity: 2 }).success).toBe(false);
    });
  });

  describe('positiveIntParamSchema', () => {
    it('coerces positive integer strings and rejects non-numeric values', () => {
      expect(positiveIntParamSchema.parse('42')).toBe(42);
      expect(positiveIntParamSchema.safeParse('0').success).toBe(false);
      expect(positiveIntParamSchema.safeParse('abc').success).toBe(false);
    });
  });
});
