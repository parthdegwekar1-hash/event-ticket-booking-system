import { Router } from 'express';
import {
  authenticate,
  getAuthUser,
  type AuthenticatedRequest,
} from '../middleware/auth.middleware.js';
import { parseIdParam } from '../middleware/validate.middleware.js';
import type { BookingService } from '../services/booking.service.js';

export function createBookingRouter(bookingService: BookingService, jwtSecret: string): Router {
  const router = Router();
  const requireAuth = authenticate(jwtSecret);

  router.use(requireAuth);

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

  router.post('/:id/confirm', async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req.params.id);
    const { userId, role } = getAuthUser(req);
    const booking = await bookingService.confirmBooking(id, { userId, role });
    res.status(200).json(booking);
  });

  router.post('/:id/cancel', async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req.params.id);
    const { userId, role } = getAuthUser(req);
    const booking = await bookingService.cancelBooking(id, { userId, role });
    res.status(200).json(booking);
  });

  return router;
}
