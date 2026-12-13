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
      eventDate: created.eventDate,
      ticketPrice: 25,
      totalSeats: 100,
    });

    expect(result.eventCode).toBe('EVT-001');
  });

  it('rejects duplicate eventCode with ConflictError', async () => {
    const eventRepo = makeEventRepo({
      findByCode: vi.fn().mockResolvedValue(sampleEvent()),
    });
    const service = createEventService(eventRepo, makeBookingRepo());

    await expect(
      service.createEvent({
        eventCode: 'EVT-001',
        name: 'Duplicate',
        venue: 'Room A',
        eventDate: new Date(Date.now() + 86_400_000),
        ticketPrice: 20,
        totalSeats: 50,
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('adjusts availableSeats proportionally when totalSeats changes and blocks lowering below booked count', async () => {
    const existing = sampleEvent({ totalSeats: 100, availableSeats: 80 }); // 20 booked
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

  it('throws NotFoundError when getting or deleting a missing event', async () => {
    const service = createEventService(makeEventRepo(), makeBookingRepo());
    await expect(service.getEventById(99)).rejects.toThrow(NotFoundError);
    await expect(service.deleteEvent(99)).rejects.toThrow(NotFoundError);
  });
});
