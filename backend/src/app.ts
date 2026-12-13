import cors from 'cors';
import express, { type Express } from 'express';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createBookingRouter } from './routes/booking.routes.js';
import { createEventRouter } from './routes/event.routes.js';
import { createHealthRouter } from './routes/health.routes.js';
import type { AuthService } from './services/auth.service.js';
import type { BookingService } from './services/booking.service.js';
import type { EventService } from './services/event.service.js';

export interface AppDependencies {
  jwtSecret: string;
  corsOrigin: string;
  checkHealth: () => Promise<boolean>;
  authService: AuthService;
  eventService: EventService;
  bookingService: BookingService;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(cors({ origin: deps.corsOrigin }));
  app.use(express.json());

  app.use('/api/v1/health', createHealthRouter(deps.checkHealth));
  app.use('/api/v1/auth', createAuthRouter(deps.authService, deps.jwtSecret));
  app.use(
    '/api/v1/events',
    createEventRouter(deps.eventService, deps.bookingService, deps.jwtSecret),
  );
  app.use('/api/v1/bookings', createBookingRouter(deps.bookingService, deps.jwtSecret));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
