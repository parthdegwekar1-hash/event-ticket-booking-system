import type { TransactionRunner } from '../db/pool.js';
import type { BookingRepository } from '../repositories/booking.repository.js';
import type { EventRepository } from '../repositories/event.repository.js';
import type { BookingWithDetails, UserRole } from '../types/domain.js';
import { calculateTotalAmount, generateBookingReference } from '../utils/auth.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';

export interface CreateBookingDto {
  eventId: number;
  quantity: number;
}

export interface ActorContext {
  userId: number;
  role: UserRole;
}

export interface BookingService {
  createBooking(userId: number, input: CreateBookingDto): Promise<BookingWithDetails>;
  getBookingById(id: number, actor: ActorContext): Promise<BookingWithDetails>;
  listUserBookings(userId: number): Promise<BookingWithDetails[]>;
  listEventBookings(eventId: number): Promise<BookingWithDetails[]>;
  confirmBooking(id: number, actor: ActorContext): Promise<BookingWithDetails>;
  cancelBooking(id: number, actor: ActorContext): Promise<BookingWithDetails>;
}

function assertOwnerOrAdmin(ownerId: number, actor: ActorContext): void {
  if (actor.role !== 'admin' && ownerId !== actor.userId) {
    throw new ForbiddenError('You are not allowed to access this booking');
  }
}

export function createBookingService(
  txRunner: TransactionRunner,
  eventRepo: EventRepository,
  bookingRepo: BookingRepository,
): BookingService {
  return {
    async createBooking(userId: number, input: CreateBookingDto): Promise<BookingWithDetails> {
      const createdId = await txRunner.runInTransaction(async (client) => {
        const event = await eventRepo.findByIdForUpdate(input.eventId, client);
        if (!event) {
          throw new NotFoundError('Event not found');
        }
        if (event.status !== 'active') {
          throw new ConflictError('Cannot book tickets for a cancelled event');
        }
        if (event.eventDate.getTime() <= Date.now()) {
          throw new ConflictError('Cannot book tickets for an event that has already started');
        }
        if (event.availableSeats < input.quantity) {
          throw new ConflictError(
            `Only ${event.availableSeats} seat(s) remaining for this event`,
          );
        }

        const reserved = await eventRepo.reserveSeats(input.eventId, input.quantity, client);
        if (!reserved) {
          throw new ConflictError('Insufficient available seats');
        }

        const booking = await bookingRepo.create(
          {
            bookingReference: generateBookingReference(),
            userId,
            eventId: input.eventId,
            quantity: input.quantity,
            totalAmount: calculateTotalAmount(event.ticketPrice, input.quantity),
            status: 'confirmed',
          },
          client,
        );

        return booking.id;
      });

      const detail = await bookingRepo.findById(createdId);
      if (!detail) {
        throw new Error('Created booking could not be loaded');
      }
      return detail;
    },

    async getBookingById(id: number, actor: ActorContext): Promise<BookingWithDetails> {
      const booking = await bookingRepo.findById(id);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }
      assertOwnerOrAdmin(booking.userId, actor);
      return booking;
    },

    async listUserBookings(userId: number): Promise<BookingWithDetails[]> {
      return bookingRepo.listByUser(userId);
    },

    async listEventBookings(eventId: number): Promise<BookingWithDetails[]> {
      const event = await eventRepo.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }
      return bookingRepo.listByEvent(eventId);
    },

    async confirmBooking(id: number, actor: ActorContext): Promise<BookingWithDetails> {
      await txRunner.runInTransaction(async (client) => {
        const existing = await bookingRepo.findByIdForUpdate(id, client);
        if (!existing) {
          throw new NotFoundError('Booking not found');
        }
        assertOwnerOrAdmin(existing.userId, actor);
        if (existing.status === 'cancelled') {
          throw new ConflictError('Cancelled bookings cannot be confirmed');
        }
        if (existing.status === 'confirmed') {
          return;
        }
        await bookingRepo.updateStatus(id, 'confirmed', client);
      });

      const updated = await bookingRepo.findById(id);
      if (!updated) {
        throw new NotFoundError('Booking not found');
      }
      return updated;
    },

    async cancelBooking(id: number, actor: ActorContext): Promise<BookingWithDetails> {
      await txRunner.runInTransaction(async (client) => {
        const existing = await bookingRepo.findByIdForUpdate(id, client);
        if (!existing) {
          throw new NotFoundError('Booking not found');
        }
        if (existing.userId !== actor.userId) {
          throw new ForbiddenError('Only the user who made this booking can cancel it');
        }
        if (existing.status === 'cancelled') {
          throw new ConflictError('Booking is already cancelled');
        }

        const event = await eventRepo.findById(existing.eventId, client);
        if (!event) {
          throw new NotFoundError('Associated event not found');
        }
        if (event.eventDate.getTime() <= Date.now()) {
          throw new ConflictError('Cannot cancel a booking after the event has started');
        }

        await bookingRepo.updateStatus(id, 'cancelled', client);
        await eventRepo.releaseSeats(existing.eventId, existing.quantity, client);
      });

      const updated = await bookingRepo.findById(id);
      if (!updated) {
        throw new NotFoundError('Booking not found');
      }
      return updated;
    },
  };
}
