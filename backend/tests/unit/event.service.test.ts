import { describe, expect, it, vi } from 'vitest';
import { createEventService } from '../../src/services/event.service.js';
import type { EventRepository } from '../../src/repositories/event.repository.js';
import type { BookingRepository } from '../../src/repositories/booking.repository.js';
import type { Event } from '../../src/types/domain.js';
import { ConflictError, NotFoundError, ValidationError } from '../../src/utils/errors.js';

function sampleEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 1,
    eventCode: 'EVT-001',
    name: 'TDD Workshop',
    description: 'Clean tests',
    venue: 'Room A',
    category: 'conference',
    eventDate: new Date(Date.now() + 86_400_000),
    ticketPrice: 25,
    totalSeats: 100,
    availableSeats: 80,
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeEventRepo(overrides: Partial<EventRepository> = {}): EventRepository {
  return {
    list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }),
    findById: vi.fn().mockResolvedValue(null),
    findByCode: vi.fn().mockResolvedValue(null),
    findByIdForUpdate: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn().mockResolvedValue(true),
    addSeats: vi.fn(),
    reserveSeats: vi.fn(),
    releaseSeats: vi.fn(),
    ...overrides,
  };
}

function makeBookingRepo(overrides: Partial<BookingRepository> = {}): BookingRepository {
  return {
    create: vi.fn(),
    findById: vi.fn(),
    findByIdForUpdate: vi.fn(),
    listByUser: vi.fn(),
    listByEvent: vi.fn(),
    countActiveByEvent: vi.fn().mockResolvedValue(0),
    updateStatus: vi.fn(),
    ...overrides,
  };
}

describe('EventService', () => {
  it('creates an event when eventCode is unique', async () => {
    const created = sampleEvent();
    const eventRepo = makeEventRepo({ create: vi.fn().mockResolvedValue(created) });
    const service = createEventService(eventRepo, makeBookingRepo());

    const result = await service.createEvent({
      eventCode: 'EVT-001',
      name: 'TDD Workshop',
      description: 'Clean tests',
      venue: 'Room A',
      category: 'conference',
      eventDate: created.eventDate,
      ticketPrice: 25,
      totalSeats: 100,
    });

    expect(result.eventCode).toBe('EVT-001');
    expect(result.category).toBe('conference');
  });

  it('rejects duplicate eventCode on create and update with ConflictError', async () => {
    const existing1 = sampleEvent({ id: 1, eventCode: 'EVT-001' });
    const existing2 = sampleEvent({ id: 2, eventCode: 'EVT-002' });
    const eventRepo = makeEventRepo({
      findById: vi.fn().mockResolvedValue(existing1),
      findByCode: vi.fn().mockResolvedValue(existing2),
    });
    const service = createEventService(eventRepo, makeBookingRepo());

    await expect(
      service.createEvent({
        eventCode: 'EVT-002',
        name: 'Duplicate',
        venue: 'Room A',
        category: 'conference',
        eventDate: new Date(Date.now() + 86_400_000),
        ticketPrice: 20,
        totalSeats: 50,
      }),
    ).rejects.toThrow(ConflictError);

    await expect(service.updateEvent(1, { eventCode: 'EVT-002' })).rejects.toThrow(ConflictError);
  });

  it('adjusts availableSeats proportionally when totalSeats changes and blocks lowering below booked count', async () => {
    const existing = sampleEvent({ totalSeats: 100, availableSeats: 80 });
    const eventRepo = makeEventRepo({
      findById: vi.fn().mockResolvedValue(existing),
      update: vi.fn().mockImplementation(async (_id, data) => ({
        ...existing,
        ...data,
      })),
    });
    const service = createEventService(eventRepo, makeBookingRepo());

    const updated = await service.updateEvent(1, { totalSeats: 120 });
    expect(updated.totalSeats).toBe(120);
    expect(updated.availableSeats).toBe(100);

    await expect(service.updateEvent(1, { totalSeats: 15 })).rejects.toThrow(ValidationError);
  });

  it('adds seats to an existing event', async () => {
    const updated = sampleEvent({ totalSeats: 150, availableSeats: 130 });
    const eventRepo = makeEventRepo({
      addSeats: vi.fn().mockResolvedValue(updated),
    });
    const service = createEventService(eventRepo, makeBookingRepo());

    const result = await service.addSeats(1, 50);
    expect(eventRepo.addSeats).toHaveBeenCalledWith(1, 50);
    expect(result.totalSeats).toBe(150);
    expect(result.availableSeats).toBe(130);
  });

  it('prevents deleting an event that already has bookings', async () => {
    const eventRepo = makeEventRepo({
      findById: vi.fn().mockResolvedValue(sampleEvent()),
    });
    const bookingRepo = makeBookingRepo({
      countActiveByEvent: vi.fn().mockResolvedValue(2),
    });
    const service = createEventService(eventRepo, bookingRepo);

    await expect(service.deleteEvent(1)).rejects.toThrow(ConflictError);
  });

  it('throws NotFoundError when getting, adding seats, or deleting a missing event', async () => {
    const service = createEventService(makeEventRepo(), makeBookingRepo());
    await expect(service.getEventById(99)).rejects.toThrow(NotFoundError);
    await expect(service.addSeats(99, 10)).rejects.toThrow(NotFoundError);
    await expect(service.deleteEvent(99)).rejects.toThrow(NotFoundError);
  });
});
