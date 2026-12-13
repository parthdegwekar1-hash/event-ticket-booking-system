import { describe, expect, it } from 'vitest';
import {
  registerSchema,
  loginSchema,
  createEventSchema,
  updateEventSchema,
  bookTicketsSchema,
  addSeatsSchema,
  searchEventsQuerySchema,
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
    it('validates event fields including category', () => {
      const futureDate = new Date(Date.now() + 86_400_000).toISOString();
      const parsed = createEventSchema.parse({
        eventCode: 'EVT-101',
        name: 'TypeScript Conf',
        description: 'Annual conference',
        venue: 'Main Auditorium',
        category: 'Conference',
        eventDate: futureDate,
        ticketPrice: 49.99,
        totalSeats: 100,
      });

      expect(parsed.totalSeats).toBe(100);
      expect(parsed.ticketPrice).toBe(49.99);
      expect(parsed.category).toBe('conference');
    });

    it('rejects negative price, missing category, or zero seats', () => {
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
    it('allows partial updates including eventCode and rejects empty payload', () => {
      expect(updateEventSchema.safeParse({}).success).toBe(false);
      expect(updateEventSchema.safeParse({ venue: 'Hall B', category: 'concert' }).success).toBe(
        true,
      );
    });
  });

  describe('bookTicketsSchema & addSeatsSchema', () => {
    it('validates whole positive tickets count', () => {
      expect(bookTicketsSchema.parse({ tickets: 2 })).toEqual({ tickets: 2 });
      expect(bookTicketsSchema.safeParse({ tickets: 0 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: 1.5 }).success).toBe(false);
    });

    it('does not impose an arbitrary upper cap; availability is enforced by the service', () => {
      expect(bookTicketsSchema.safeParse({ tickets: 120 }).success).toBe(true);
    });

    it('validates whole positive seats to add', () => {
      expect(addSeatsSchema.parse({ seats: 50 })).toEqual({ seats: 50 });
      expect(addSeatsSchema.safeParse({ seats: 0 }).success).toBe(false);
    });
  });

  describe('searchEventsQuerySchema', () => {
    it('parses name, venue, category, date range, and price range filters', () => {
      const parsed = searchEventsQuerySchema.parse({
        name: 'Summit',
        category: 'conference',
        minPrice: '10',
        maxPrice: '100',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(parsed.minPrice).toBe(10);
      expect(parsed.maxPrice).toBe(100);
      expect(parsed.category).toBe('conference');
    });

    it('rejects minPrice greater than maxPrice', () => {
      expect(
        searchEventsQuerySchema.safeParse({ minPrice: '100', maxPrice: '20' }).success,
      ).toBe(false);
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
