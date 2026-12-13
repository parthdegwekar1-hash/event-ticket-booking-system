import { Router } from 'express';
import {
  authenticate,
  getAuthUser,
  type AuthenticatedRequest,
} from '../middleware/auth.middleware.js';
import { parseIdParam, validateBody } from '../middleware/validate.middleware.js';
import type { BookingService, CreateBookingDto } from '../services/booking.service.js';
import { createBookingSchema } from '../utils/validators.js';

export function createBookingRouter(bookingService: BookingService, jwtSecret: string): Router {
  const router = Router();
  const requireAuth = authenticate(jwtSecret);

  router.use(requireAuth);

  router.post('/', validateBody(createBookingSchema), async (req: AuthenticatedRequest, res) => {
    const { userId } = getAuthUser(req);
    const created = await bookingService.createBooking(userId, req.body as CreateBookingDto);
    res.status(201).json(created);
  });

  router.get('/me', async (req: AuthenticatedRequest, res) => {
    const { userId } = getAuthUser(req);
    const bookings = await bookingService.listUserBookings(userId);
    res.status(200).json({ items: bookings });
  });

  router.get('/:id', async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req.params.id);
    const { userId, role } = getAuthUser(req);
    const booking = await bookingService.getBookingById(id, { userId, role });
    res.status(200).json(booking);
  });

  router.patch('/:id/confirm', async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req.params.id);
    const { userId, role } = getAuthUser(req);
    const booking = await bookingService.confirmBooking(id, { userId, role });
    res.status(200).json(booking);
  });

  router.patch('/:id/cancel', async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req.params.id);
    const { userId, role } = getAuthUser(req);
    const booking = await bookingService.cancelBooking(id, { userId, role });
    res.status(200).json(booking);
  });

  return router;
}
