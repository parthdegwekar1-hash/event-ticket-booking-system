import type { BookingRepository } from '../repositories/booking.repository.js';
import type {
  CreateEventInput,
  EventRepository,
  ListEventsFilter,
  PaginatedEvents,
  UpdateEventInput,
} from '../repositories/event.repository.js';
import type { Event } from '../types/domain.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';

export interface EventService {
  listEvents(filter: ListEventsFilter): Promise<PaginatedEvents>;
  getEventById(id: number): Promise<Event>;
  createEvent(input: CreateEventInput): Promise<Event>;
  updateEvent(id: number, input: Omit<UpdateEventInput, 'availableSeats'>): Promise<Event>;
  addSeats(id: number, seats: number): Promise<Event>;
  deleteEvent(id: number): Promise<void>;
}

export function createEventService(
  eventRepo: EventRepository,
  bookingRepo: BookingRepository,
): EventService {
  return {
    async listEvents(filter: ListEventsFilter): Promise<PaginatedEvents> {
      return eventRepo.list(filter);
    },

    async getEventById(id: number): Promise<Event> {
      const event = await eventRepo.findById(id);
      if (!event) {
        throw new NotFoundError('Event not found');
      }
      return event;
    },

    async createEvent(input: CreateEventInput): Promise<Event> {
      const existing = await eventRepo.findByCode(input.eventCode);
      if (existing) {
        throw new ConflictError(`Event code '${input.eventCode}' already exists`);
      }
      return eventRepo.create(input);
    },

    async updateEvent(
      id: number,
      input: Omit<UpdateEventInput, 'availableSeats'>,
    ): Promise<Event> {
      const existing = await eventRepo.findById(id);
      if (!existing) {
        throw new NotFoundError('Event not found');
      }

      if (input.eventCode && input.eventCode !== existing.eventCode) {
        const duplicate = await eventRepo.findByCode(input.eventCode);
        if (duplicate && duplicate.id !== id) {
          throw new ConflictError(`Event code '${input.eventCode}' already exists`);
        }
      }

      const payload: UpdateEventInput = { ...input };

      if (input.totalSeats !== undefined) {
        const bookedSeats = existing.totalSeats - existing.availableSeats;
        if (input.totalSeats < bookedSeats) {
          throw new ValidationError(
            `totalSeats (${input.totalSeats}) cannot be less than already booked seats (${bookedSeats})`,
          );
        }
        payload.availableSeats = input.totalSeats - bookedSeats;
      }

      const updated = await eventRepo.update(id, payload);
      if (!updated) {
        throw new NotFoundError('Event not found');
      }
      return updated;
    },

    async addSeats(id: number, seats: number): Promise<Event> {
      const updated = await eventRepo.addSeats(id, seats);
      if (!updated) {
        throw new NotFoundError('Event not found');
      }
      return updated;
    },

    async deleteEvent(id: number): Promise<void> {
      const existing = await eventRepo.findById(id);
      if (!existing) {
        throw new NotFoundError('Event not found');
      }

      const bookingCount = await bookingRepo.countActiveByEvent(id);
      if (bookingCount > 0) {
        throw new ConflictError(
          'Cannot delete an event with existing bookings; cancel the event instead',
        );
      }

      await eventRepo.delete(id);
    },
  };
}
