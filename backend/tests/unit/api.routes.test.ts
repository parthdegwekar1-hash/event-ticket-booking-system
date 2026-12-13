import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import type { AuthService } from '../../src/services/auth.service.js';
import type { EventService } from '../../src/services/event.service.js';
import type { BookingService } from '../../src/services/booking.service.js';
import { signAuthToken } from '../../src/utils/auth.js';
import { ConflictError, NotFoundError } from '../../src/utils/errors.js';

const JWT_SECRET = 'route-unit-test-secret-32-characters-long';

function makeToken(role: 'user' | 'admin', userId = 1) {
  return signAuthToken({ userId, email: `${role}@example.com`, role }, JWT_SECRET, '1h');
}

function setupApp() {
  const futureDate = new Date(Date.now() + 86_400_000);

  const authService: AuthService = {
    register: vi.fn().mockResolvedValue({
      user: { id: 1, name: 'Ada', email: 'ada@example.com', role: 'user', createdAt: new Date() },
      token: 'jwt-token',
    }),
    login: vi.fn().mockResolvedValue({
      user: { id: 1, name: 'Ada', email: 'ada@example.com', role: 'user', createdAt: new Date() },
      token: 'jwt-token',
    }),
    getProfile: vi.fn().mockResolvedValue({
      id: 1,
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
      createdAt: new Date(),
    }),
  };

  const sampleEvt = {
    id: 1,
    eventCode: 'EVT-1',
    name: 'Summit',
    description: 'Tech summit',
    venue: 'Hall A',
    category: 'conference',
    eventDate: futureDate,
    ticketPrice: 50,
    totalSeats: 100,
    availableSeats: 90,
    status: 'active' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const eventService: EventService = {
    listEvents: vi.fn().mockResolvedValue({ items: [sampleEvt], total: 1, page: 1, limit: 20 }),
    getEventById: vi.fn().mockResolvedValue(sampleEvt),
    createEvent: vi.fn().mockResolvedValue({ ...sampleEvt, id: 2, eventCode: 'EVT-2' }),
    updateEvent: vi.fn().mockResolvedValue({ ...sampleEvt, venue: 'Updated Hall' }),
    addSeats: vi.fn().mockResolvedValue({ ...sampleEvt, totalSeats: 150, availableSeats: 140 }),
    deleteEvent: vi.fn().mockResolvedValue(undefined),
  };

  const bookingService: BookingService = {
    createBooking: vi.fn().mockResolvedValue({
      id: 10,
      bookingReference: 'BKG-1234ABCD',
      userId: 1,
      eventId: 1,
      quantity: 2,
      totalAmount: 100,
      status: 'confirmed',
      createdAt: new Date(),
      updatedAt: new Date(),
      eventCode: 'EVT-1',
      eventName: 'Summit',
      venue: 'Hall A',
      category: 'conference',
      eventDate: futureDate,
    }),
    getBookingById: vi.fn(),
    listUserBookings: vi.fn().mockResolvedValue([]),
    listEventBookings: vi.fn().mockResolvedValue([]),
    cancelBooking: vi.fn().mockResolvedValue({
      id: 10,
      bookingReference: 'BKG-1234ABCD',
      userId: 1,
      eventId: 1,
      quantity: 2,
      totalAmount: 100,
      status: 'cancelled',
      createdAt: new Date(),
      updatedAt: new Date(),
      eventCode: 'EVT-1',
      eventName: 'Summit',
      venue: 'Hall A',
      category: 'conference',
      eventDate: futureDate,
    }),
  };

  const app = createApp({
    jwtSecret: JWT_SECRET,
    corsOrigin: 'http://localhost:5173',
    checkHealth: vi.fn().mockResolvedValue(true),
    authService,
    eventService,
    bookingService,
  });

  return { app, authService, eventService, bookingService };
}

describe('PDF-aligned Express API routes (/api/...)', () => {
  it('returns health status on GET /api/health', async () => {
    const { app } = setupApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });

  it('registers and logs in users on /api/auth/*', async () => {
    const { app } = setupApp();

    const invalid = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'bad', password: '123' });
    expect(invalid.status).toBe(400);

    const valid = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'Password123!' });
    expect(valid.status).toBe(201);
    expect(valid.body.token).toBe('jwt-token');
  });

  it('supports GET /api/events/search with category and price range', async () => {
    const { app, eventService } = setupApp();
    const res = await request(app)
      .get('/api/events/search')
      .query({ category: 'conference', minPrice: '20', maxPrice: '100' });

    expect(res.status).toBe(200);
    expect(eventService.listEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'conference',
        minPrice: 20,
        maxPrice: 100,
      }),
    );
  });

  it('enforces admin role on POST, PUT, DELETE /api/events and POST /api/events/:id/add-seats', async () => {
    const { app } = setupApp();
    const userToken = makeToken('user', 1);
    const adminToken = makeToken('admin', 2);

    const unauth = await request(app).post('/api/events').send({});
    expect(unauth.status).toBe(401);

    const payload = {
      eventCode: 'EVT-2',
      name: 'New Event',
      venue: 'Hall B',
      category: 'concert',
      eventDate: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: 30,
      totalSeats: 50,
    };

    const forbidden = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(created.status).toBe(201);

    const updated = await request(app)
      .put('/api/events/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ venue: 'Updated Hall' });
    expect(updated.status).toBe(200);
    expect(updated.body.venue).toBe('Updated Hall');

    const addedSeats = await request(app)
      .post('/api/events/1/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(addedSeats.status).toBe(200);
    expect(addedSeats.body.totalSeats).toBe(150);
  });

  it('validates ID params and maps domain errors to HTTP statuses', async () => {
    const { app, eventService } = setupApp();
    vi.mocked(eventService.getEventById).mockRejectedValueOnce(new NotFoundError('Event not found'));

    const badId = await request(app).get('/api/events/not-a-number');
    expect(badId.status).toBe(400);

    const missing = await request(app).get('/api/events/999');
    expect(missing.status).toBe(404);
  });

  it('books via POST /api/events/:id/book { tickets } and cancels via POST /api/bookings/:id/cancel', async () => {
    const { app, bookingService } = setupApp();
    const userToken = makeToken('user', 1);

    const booked = await request(app)
      .post('/api/events/1/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(booked.status).toBe(201);
    expect(bookingService.createBooking).toHaveBeenCalledWith(1, { eventId: 1, quantity: 2 });

    vi.mocked(bookingService.createBooking).mockRejectedValueOnce(
      new ConflictError('Insufficient seats'),
    );
    const conflict = await request(app)
      .post('/api/events/1/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(conflict.status).toBe(409);

    const cancelled = await request(app)
      .post('/api/bookings/10/cancel')
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');
  });

  it('rejects invalid ticket counts with 400 and never calls the booking service', async () => {
    const { app, bookingService } = setupApp();
    const userToken = makeToken('user', 1);

    for (const tickets of [0, -1, 1.5, 'two']) {
      const res = await request(app)
        .post('/api/events/1/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets });
      expect(res.status).toBe(400);
    }
    expect(bookingService.createBooking).not.toHaveBeenCalled();
  });

  it('does not expose a /confirm endpoint (bookings are only confirmed or cancelled)', async () => {
    const { app } = setupApp();
    const res = await request(app)
      .post('/api/bookings/10/confirm')
      .set('Authorization', `Bearer ${makeToken('user', 1)}`);
    expect(res.status).toBe(404);
  });
});
