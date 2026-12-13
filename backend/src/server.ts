import type jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { checkDatabaseHealth, createPool, createTransactionRunner } from './db/pool.js';
import { createBookingRepository } from './repositories/booking.repository.js';
import { createEventRepository } from './repositories/event.repository.js';
import { createUserRepository } from './repositories/user.repository.js';
import { createAuthService } from './services/auth.service.js';
import { createBookingService } from './services/booking.service.js';
import { createEventService } from './services/event.service.js';

function startServer(): void {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  const txRunner = createTransactionRunner(pool);

  const userRepo = createUserRepository(pool);
  const eventRepo = createEventRepository(pool);
  const bookingRepo = createBookingRepository(pool);

  const authService = createAuthService(
    userRepo,
    config.jwtSecret,
    config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  );
  const eventService = createEventService(eventRepo, bookingRepo);
  const bookingService = createBookingService(txRunner, eventRepo, bookingRepo);

  const app = createApp({
    jwtSecret: config.jwtSecret,
    corsOrigin: config.corsOrigin,
    checkHealth: () => checkDatabaseHealth(pool),
    authService,
    eventService,
    bookingService,
  });

  const server = app.listen(config.port, () => {
    console.log(`Event Ticket Booking API listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
