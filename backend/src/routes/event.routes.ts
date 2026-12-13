import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { parseIdParam, validateBody } from '../middleware/validate.middleware.js';
import type { CreateEventInput, UpdateEventInput } from '../repositories/event.repository.js';
import type { BookingService } from '../services/booking.service.js';
import type { EventService } from '../services/event.service.js';
import { ValidationError } from '../utils/errors.js';
import {
  createEventSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from '../utils/validators.js';

export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService,
  jwtSecret: string,
): Router {
  const router = Router();
  const requireAuth = authenticate(jwtSecret);
  const requireAdmin = requireRole('admin');

  router.get('/', async (req, res) => {
    const parsed = listEventsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid query parameters', parsed.error.flatten());
    }
    const result = await eventService.listEvents(parsed.data);
    res.status(200).json(result);
  });

  router.get('/:id', async (req, res) => {
    const id = parseIdParam(req.params.id);
    const event = await eventService.getEventById(id);
    res.status(200).json(event);
  });

  router.post('/', requireAuth, requireAdmin, validateBody(createEventSchema), async (req, res) => {
    const created = await eventService.createEvent(req.body as CreateEventInput);
    res.status(201).json(created);
  });

  router.patch(
    '/:id',
    requireAuth,
    requireAdmin,
    validateBody(updateEventSchema),
    async (req, res) => {
      const id = parseIdParam(req.params.id);
      const updated = await eventService.updateEvent(
        id,
        req.body as Omit<UpdateEventInput, 'availableSeats'>,
      );
      res.status(200).json(updated);
    },
  );

  router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    const id = parseIdParam(req.params.id);
    await eventService.deleteEvent(id);
    res.status(204).send();
  });

  router.get('/:id/bookings', requireAuth, requireAdmin, async (req, res) => {
    const id = parseIdParam(req.params.id);
    const bookings = await bookingService.listEventBookings(id);
    res.status(200).json({ items: bookings });
  });

  return router;
}
