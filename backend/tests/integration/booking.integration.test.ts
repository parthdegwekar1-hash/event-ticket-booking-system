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

  it('prevents overbooking under concurrent requests, supports add-seats, rejects past events, and restores seats on cancel', async () => {
    const adminHash = await hashPassword('Admin123!');
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
      ['Admin', 'admin@test.com', adminHash],
    );

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'Admin123!' });
    const adminToken = adminLogin.body.token as string;

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONC-1',
        name: 'Limited Seat Show',
        venue: 'Main Hall',
        category: 'concert',
        eventDate: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: 40,
        totalSeats: 3,
      });
    expect(eventRes.status).toBe(201);
    const eventId = eventRes.body.id as number;

    const pastEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-1',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'theatre',
        eventDate: new Date(Date.now() - 86_400_000).toISOString(),
        ticketPrice: 25,
        totalSeats: 10,
      });
    expect(pastEventRes.status).toBe(201);
    const pastEventId = pastEventRes.body.id as number;

    const userRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Buyer', email: 'buyer@test.com', password: 'Password123!' });
    const userToken = userRes.body.token as string;

    // Booking past event is rejected
    const pastAttempt = await request(app)
      .post(`/api/events/${pastEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(pastAttempt.status).toBe(409);

    // Concurrent booking attempts for 3 seats
    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 }),
      ),
    );

    const successes = attempts.filter((r) => r.status === 201);
    const conflicts = attempts.filter((r) => r.status === 409);

    expect(successes).toHaveLength(3);
    expect(conflicts).toHaveLength(2);

    const afterBookEvent = await request(app).get(`/api/events/${eventId}`);
    expect(afterBookEvent.body.availableSeats).toBe(0);

    // Admin adds 5 seats
    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(addSeatsRes.status).toBe(200);
    expect(addSeatsRes.body.totalSeats).toBe(8);
    expect(addSeatsRes.body.availableSeats).toBe(5);

    // Cancel booking restores seat
    const bookingId = successes[0]!.body.id as number;
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe('cancelled');

    const afterCancelEvent = await request(app).get(`/api/events/${eventId}`);
    expect(afterCancelEvent.body.availableSeats).toBe(6);

    // Cancelling twice is rejected and seats do not change again
    const cancelAgain = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelAgain.status).toBe(409);
    const afterSecondCancel = await request(app).get(`/api/events/${eventId}`);
    expect(afterSecondCancel.body.availableSeats).toBe(6);
  });

  it('stores booking status as confirmed or cancelled only (DB constraint)', async () => {
    const columnDefault = await pool.query<{ column_default: string }>(
      `SELECT column_default FROM information_schema.columns
       WHERE table_name = 'bookings' AND column_name = 'status'`,
    );
    expect(columnDefault.rows[0]?.column_default).toContain('confirmed');

    const userHash = await hashPassword('Password123!');
    const user = await pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash) VALUES ('U', 'u@test.com', $1) RETURNING id`,
      [userHash],
    );
    const evt = await pool.query<{ id: string }>(
      `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, total_seats, available_seats)
       VALUES ('DB-1', 'DB Event', 'Hall', 'concert', NOW() + INTERVAL '1 day', 10, 5, 5) RETURNING id`,
    );

    await expect(
      pool.query(
        `INSERT INTO bookings (booking_reference, user_id, event_id, quantity, total_amount, status)
         VALUES ('BKG-PENDING1', $1, $2, 1, 10, 'pending')`,
        [user.rows[0]!.id, evt.rows[0]!.id],
      ),
    ).rejects.toThrow();
  });
});
