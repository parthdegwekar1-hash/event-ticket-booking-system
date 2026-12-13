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

/** The authenticated user performing an action, taken from the verified JWT. */
export interface ActorContext {
  userId: number;
  role: UserRole;
}

/**
 * Booking use cases. Every operation that changes seat counts runs inside a
 * single database transaction so seats and bookings can never drift apart.
 */
export interface BookingService {
  createBooking(userId: number, input: CreateBookingDto): Promise<BookingWithDetails>;
  getBookingById(id: number, actor: ActorContext): Promise<BookingWithDetails>;
  listUserBookings(userId: number): Promise<BookingWithDetails[]>;
  listEventBookings(eventId: number): Promise<BookingWithDetails[]>;
  cancelBooking(id: number, actor: ActorContext): Promise<BookingWithDetails>;
}

function hasStarted(eventDate: Date): boolean {
  return eventDate.getTime() <= Date.now();
}

export function createBookingService(
  txRunner: TransactionRunner,
  eventRepo: EventRepository,
  bookingRepo: BookingRepository,
): BookingService {
  return {
    /**
     * Books tickets for an event.
     *
     * The event row is locked with SELECT ... FOR UPDATE, so concurrent requests
     * for the same event are processed one at a time. This is what prevents two
     * buyers from both taking the last seat. The price is read inside the same
     * transaction, so the stored total reflects the price at booking time.
     */
    async createBooking(userId: number, input: CreateBookingDto): Promise<BookingWithDetails> {
      const createdId = await txRunner.runInTransaction(async (client) => {
        const event = await eventRepo.findByIdForUpdate(input.eventId, client);
        if (!event) {
          throw new NotFoundError('Event not found');
        }
        if (event.status !== 'active') {
          throw new ConflictError('Cannot book tickets for a cancelled event');
        }
        if (hasStarted(event.eventDate)) {
          throw new ConflictError('Cannot book tickets for an event that has already started');
        }
        if (event.availableSeats < input.quantity) {
          throw new ConflictError(
            `Only ${event.availableSeats} seat(s) remaining for this event`,
          );
        }

        // Defensive second check at the SQL level (available_seats >= quantity).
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

    /** Owners can view their own bookings; admins can view any booking. */
    async getBookingById(id: number, actor: ActorContext): Promise<BookingWithDetails> {
      const booking = await bookingRepo.findById(id);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }
      if (actor.role !== 'admin' && booking.userId !== actor.userId) {
        throw new ForbiddenError('You are not allowed to access this booking');
      }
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

    /**
     * Cancels a booking and returns its tickets to the event.
     *
     * Rules: only the user who made the booking may cancel it (admins included
     * in that restriction), only before the event starts, and only once. The
     * booking row is locked so two simultaneous cancel requests cannot both
     * release seats.
     */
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
        if (hasStarted(event.eventDate)) {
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
