import { z } from 'zod';

const trimmedNonEmpty = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const registerSchema = z.object({
  name: trimmedNonEmpty(2, 100, 'Name'),
  email: z.string().trim().toLowerCase().email('Invalid email address').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const createEventSchema = z.object({
  eventCode: trimmedNonEmpty(2, 50, 'Event code').toUpperCase(),
  name: trimmedNonEmpty(2, 200, 'Event name'),
  description: z.string().trim().max(2000).optional().nullable(),
  venue: trimmedNonEmpty(2, 255, 'Venue'),
  category: trimmedNonEmpty(2, 50, 'Category').toLowerCase(),
  eventDate: z.coerce.date({ invalid_type_error: 'Invalid event date' }),
  ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative'),
  totalSeats: z.coerce.number().int().min(1, 'Total seats must be at least 1'),
});

export const updateEventSchema = z
  .object({
    eventCode: trimmedNonEmpty(2, 50, 'Event code').toUpperCase().optional(),
    name: trimmedNonEmpty(2, 200, 'Event name').optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    venue: trimmedNonEmpty(2, 255, 'Venue').optional(),
    category: trimmedNonEmpty(2, 50, 'Category').toLowerCase().optional(),
    eventDate: z.coerce.date({ invalid_type_error: 'Invalid event date' }).optional(),
    ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative').optional(),
    totalSeats: z.coerce.number().int().min(1, 'Total seats must be at least 1').optional(),
    status: z.enum(['active', 'cancelled']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listEventsQuerySchema = z.object({
  includePast: z.coerce.boolean().optional(),
  status: z.enum(['active', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const searchEventsQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    name: z.string().trim().max(100).optional(),
    venue: z.string().trim().max(100).optional(),
    category: z.string().trim().toLowerCase().max(50).optional(),
    startDate: z.coerce.date({ invalid_type_error: 'Invalid startDate' }).optional(),
    endDate: z.coerce.date({ invalid_type_error: 'Invalid endDate' }).optional(),
    minPrice: z.coerce.number().min(0, 'minPrice cannot be negative').optional(),
    maxPrice: z.coerce.number().min(0, 'maxPrice cannot be negative').optional(),
    includePast: z.coerce.boolean().optional(),
    status: z.enum(['active', 'cancelled']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice' },
  )
  .refine(
    (data) =>
      data.startDate === undefined ||
      data.endDate === undefined ||
      data.startDate <= data.endDate,
    { message: 'startDate cannot be after endDate' },
  );

/**
 * Ticket count must be a whole number >= 1. The upper bound (seats available)
 * is enforced inside the booking transaction, where the current value is locked.
 */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Ticket count must be a number' })
    .int('Ticket count must be a whole number')
    .min(1, 'At least 1 ticket must be booked'),
});

export const addSeatsSchema = z.object({
  seats: z.coerce
    .number()
    .int('Seats must be a whole number')
    .min(1, 'Must add at least 1 seat')
    .max(10000, 'Cannot add more than 10000 seats at once'),
});

export const positiveIntParamSchema = z.coerce
  .number()
  .int('ID must be an integer')
  .positive('ID must be a positive integer');
