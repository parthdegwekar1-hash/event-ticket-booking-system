import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config/env.js';
import { runMigrations } from '../../src/db/migrate.js';
import { checkDatabaseHealth, createPool, createTransactionRunner } from '../../src/db/pool.js';
import { createBookingRepository } from '../../src/repositories/booking.repository.js';
import { createEventRepository } from '../../src/repositories/event.repository.js';
import { createUserRepository } from '../../src/repositories/user.repository.js';
import { createAuthService } from '../../src/services/auth.service.js';
import { createBookingService } from '../../src/services/booking.service.js';
import { createEventService } from '../../src/services/event.service.js';
import { hashPassword } from '../../src/utils/auth.js';

const runDbTests = process.env.RUN_DB_TESTS === 'true';

describe.runIf(runDbTests)('PostgreSQL Integration: Event Ticket Booking API', () => {
  const config = loadConfig();
  const dbUrl = process.env.TEST_DATABASE_URL ?? config.databaseUrl;
  let pool: Pool;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    await runMigrations(dbUrl);
    pool = createPool(dbUrl);
    const txRunner = createTransactionRunner(pool);
    const userRepo = createUserRepository(pool);
    const eventRepo = createEventRepository(pool);
    const bookingRepo = createBookingRepository(pool);

    app = createApp({
      jwtSecret: config.jwtSecret,
      corsOrigin: config.corsOrigin,
      checkHealth: () => checkDatabaseHealth(pool),
      authService: createAuthService(userRepo, config.jwtSecret, '1h'),
      eventService: createEventService(eventRepo, bookingRepo),
      bookingService: createBookingService(txRunner, eventRepo, bookingRepo),
    });
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
  });

  it('prevents overbooking under concurrent booking requests and restores seats on cancel', async () => {
    const adminHash = await hashPassword('Admin123!');
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
      ['Admin', 'admin@test.com', adminHash],
    );

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'Admin123!' });
    const adminToken = adminLogin.body.token as string;

    const eventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONC-1',
        name: 'Limited Seat Show',
        venue: 'Main Hall',
        eventDate: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: 40,
        totalSeats: 3,
      });
    expect(eventRes.status).toBe(201);
    const eventId = eventRes.body.id as number;

    const userRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Buyer', email: 'buyer@test.com', password: 'Password123!' });
    const userToken = userRes.body.token as string;

    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ eventId, quantity: 1 }),
      ),
    );

    const successes = attempts.filter((r) => r.status === 201);
    const conflicts = attempts.filter((r) => r.status === 409);

    expect(successes).toHaveLength(3);
    expect(conflicts).toHaveLength(2);

    const afterBookEvent = await request(app).get(`/api/v1/events/${eventId}`);
    expect(afterBookEvent.body.availableSeats).toBe(0);

    const bookingId = successes[0]!.body.id as number;
    const cancelRes = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe('cancelled');

    const afterCancelEvent = await request(app).get(`/api/v1/events/${eventId}`);
    expect(afterCancelEvent.body.availableSeats).toBe(1);
  });
});
