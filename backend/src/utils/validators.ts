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
  eventDate: z.coerce.date({ invalid_type_error: 'Invalid event date' }),
  ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative'),
  totalSeats: z.coerce.number().int().min(1, 'Total seats must be at least 1'),
});

export const updateEventSchema = z
  .object({
    name: trimmedNonEmpty(2, 200, 'Event name').optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    venue: trimmedNonEmpty(2, 255, 'Venue').optional(),
    eventDate: z.coerce.date({ invalid_type_error: 'Invalid event date' }).optional(),
    ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative').optional(),
    totalSeats: z.coerce.number().int().min(1, 'Total seats must be at least 1').optional(),
    status: z.enum(['active', 'cancelled']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listEventsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createBookingSchema = z.object({
  eventId: z.coerce.number().int().positive('eventId must be a positive integer'),
  quantity: z.coerce
    .number()
    .int()
    .min(1, 'Quantity must be at least 1')
    .max(50, 'Cannot book more than 50 tickets in one request'),
});

export const positiveIntParamSchema = z.coerce
  .number()
  .int('ID must be an integer')
  .positive('ID must be a positive integer');
