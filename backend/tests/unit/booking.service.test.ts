import { describe, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import { createBookingService } from '../../src/services/booking.service.js';
import type { TransactionRunner } from '../../src/db/pool.js';
import type { EventRepository } from '../../src/repositories/event.repository.js';
import type { BookingRepository } from '../../src/repositories/booking.repository.js';
import type { Booking, Event } from '../../src/types/domain.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../src/utils/errors.js';

function makeTxRunner(): TransactionRunner {
  const fakeClient = {} as PoolClient;
  return {
    runInTransaction: async (fn) => fn(fakeClient),
  };
}

function sampleEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 10,
    eventCode: 'EVT-10',
    name: 'Concert',
    description: null,
    venue: 'Arena',
    category: 'concert',
    eventDate: new Date(Date.now() + 86_400_000),
    ticketPrice: 50,
    totalSeats: 100,
    availableSeats: 10,
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function sampleBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 55,
    bookingReference: 'BKG-ABCD1234',
    userId: 1,
    eventId: 10,
    quantity: 2,
    totalAmount: 100,
    status: 'confirmed',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('BookingService', () => {
  it('creates a confirmed booking inside a transaction when event is upcoming and seats are available', async () => {
    const evt = sampleEvent({ availableSeats: 10, ticketPrice: 45.5 });
    const booking = sampleBooking({ quantity: 3, totalAmount: 136.5 });

    const eventRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(evt),
      reserveSeats: vi.fn().mockResolvedValue({ ...evt, availableSeats: 7 }),
    } as unknown as EventRepository;

    const bookingRepo = {
      create: vi.fn().mockResolvedValue(booking),
      findById: vi.fn().mockResolvedValue({
        ...booking,
        eventCode: evt.eventCode,
        eventName: evt.name,
        venue: evt.venue,
        category: evt.category,
        eventDate: evt.eventDate,
      }),
    } as unknown as BookingRepository;

    const service = createBookingService(makeTxRunner(), eventRepo, bookingRepo);
    const created = await service.createBooking(1, { eventId: 10, quantity: 3 });

    expect(eventRepo.reserveSeats).toHaveBeenCalledWith(10, 3, expect.anything());
    expect(bookingRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        eventId: 10,
        quantity: 3,
        totalAmount: 136.5,
        status: 'confirmed',
      }),
      expect.anything(),
    );
    expect(created.totalAmount).toBe(136.5);
  });

  it('rejects booking for past events, cancelled events, or missing events', async () => {
    const pastEventRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(
        sampleEvent({ eventDate: new Date(Date.now() - 60_000) }),
      ),
    } as unknown as EventRepository;
    const servicePast = createBookingService(makeTxRunner(), pastEventRepo, {} as BookingRepository);
    await expect(servicePast.createBooking(1, { eventId: 10, quantity: 1 })).rejects.toThrow(
      ConflictError,
    );

    const missingRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(null),
    } as unknown as EventRepository;
    const serviceMissing = createBookingService(makeTxRunner(), missingRepo, {} as BookingRepository);
    await expect(serviceMissing.createBooking(1, { eventId: 99, quantity: 1 })).rejects.toThrow(
      NotFoundError,
    );

    const cancelledRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(sampleEvent({ status: 'cancelled' })),
    } as unknown as EventRepository;
    const serviceCancelled = createBookingService(
      makeTxRunner(),
      cancelledRepo,
      {} as BookingRepository,
    );
    await expect(serviceCancelled.createBooking(1, { eventId: 10, quantity: 1 })).rejects.toThrow(
      ConflictError,
    );
  });

  it('rejects booking when requested seats exceed availability', async () => {
    const evt = sampleEvent({ availableSeats: 2 });
    const eventRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(evt),
      reserveSeats: vi.fn().mockResolvedValue(null),
    } as unknown as EventRepository;

    const service = createBookingService(makeTxRunner(), eventRepo, {} as BookingRepository);
    await expect(service.createBooking(1, { eventId: 10, quantity: 5 })).rejects.toThrow(
      ConflictError,
    );
  });

  it('cancels a booking before event starts and restores seats', async () => {
    const existing = sampleBooking({ userId: 1, status: 'confirmed', quantity: 2 });
    const futureEvt = sampleEvent({ eventDate: new Date(Date.now() + 86_400_000) });

    const eventRepo = {
      findById: vi.fn().mockResolvedValue(futureEvt),
      releaseSeats: vi.fn().mockResolvedValue({ ...futureEvt, availableSeats: 12 }),
    } as unknown as EventRepository;
    const bookingRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(existing),
      updateStatus: vi.fn().mockResolvedValue({ ...existing, status: 'cancelled' }),
      findById: vi.fn().mockResolvedValue({
        ...existing,
        status: 'cancelled',
        eventCode: futureEvt.eventCode,
        eventName: futureEvt.name,
        venue: futureEvt.venue,
        category: futureEvt.category,
        eventDate: futureEvt.eventDate,
      }),
    } as unknown as BookingRepository;

    const service = createBookingService(makeTxRunner(), eventRepo, bookingRepo);
    const cancelled = await service.cancelBooking(55, { userId: 1, role: 'user' });

    expect(bookingRepo.updateStatus).toHaveBeenCalledWith(55, 'cancelled', expect.anything());
    expect(eventRepo.releaseSeats).toHaveBeenCalledWith(10, 2, expect.anything());
    expect(cancelled.status).toBe('cancelled');
  });

  it('rejects cancelling the same booking twice and leaves seats unchanged', async () => {
    const alreadyCancelled = sampleBooking({ userId: 1, status: 'cancelled' });
    const eventRepo = {
      findById: vi.fn(),
      releaseSeats: vi.fn(),
    } as unknown as EventRepository;
    const bookingRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(alreadyCancelled),
      updateStatus: vi.fn(),
    } as unknown as BookingRepository;

    const service = createBookingService(makeTxRunner(), eventRepo, bookingRepo);
    await expect(service.cancelBooking(55, { userId: 1, role: 'user' })).rejects.toThrow(
      ConflictError,
    );
    expect(bookingRepo.updateStatus).not.toHaveBeenCalled();
    expect(eventRepo.releaseSeats).not.toHaveBeenCalled();
  });

  it('does not expose a pending/confirm workflow (bookings are confirmed on creation)', () => {
    const service = createBookingService(
      makeTxRunner(),
      {} as EventRepository,
      {} as BookingRepository,
    );
    expect('confirmBooking' in service).toBe(false);
  });

  it('rejects cancellation after event starts or by another user', async () => {
    const existing = sampleBooking({ userId: 1, status: 'confirmed' });
    const pastEvt = sampleEvent({ eventDate: new Date(Date.now() - 60_000) });

    const eventRepo = {
      findById: vi.fn().mockResolvedValue(pastEvt),
    } as unknown as EventRepository;
    const bookingRepo = {
      findByIdForUpdate: vi.fn().mockResolvedValue(existing),
      findById: vi.fn().mockResolvedValue({
        ...existing,
        eventCode: 'EVT-10',
        eventName: 'Concert',
        venue: 'Arena',
        category: 'concert',
        eventDate: pastEvt.eventDate,
      }),
    } as unknown as BookingRepository;

    const service = createBookingService(makeTxRunner(), eventRepo, bookingRepo);

    // Another user (even admin) cannot cancel someone else's booking
    await expect(service.cancelBooking(55, { userId: 2, role: 'user' })).rejects.toThrow(
      ForbiddenError,
    );
    await expect(service.cancelBooking(55, { userId: 2, role: 'admin' })).rejects.toThrow(
      ForbiddenError,
    );
    // Owner cannot cancel after event has started
    await expect(service.cancelBooking(55, { userId: 1, role: 'user' })).rejects.toThrow(
      ConflictError,
    );
  });
});
