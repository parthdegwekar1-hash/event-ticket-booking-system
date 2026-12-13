import type { DbClient } from '../db/pool.js';
import type { Booking, BookingStatus, BookingWithDetails } from '../types/domain.js';

interface BookingRow {
  id: string;
  booking_reference: string;
  user_id: string;
  event_id: string;
  quantity: number;
  total_amount: string;
  status: BookingStatus;
  created_at: Date;
  updated_at: Date;
}

interface BookingDetailRow extends BookingRow {
  event_code: string;
  event_name: string;
  venue: string;
  category: string;
  event_date: Date;
  user_name?: string;
  user_email?: string;
}

export interface CreateBookingInput {
  bookingReference: string;
  userId: number;
  eventId: number;
  quantity: number;
  totalAmount: number;
  status?: BookingStatus;
}

export interface BookingRepository {
  create(input: CreateBookingInput, client: DbClient): Promise<Booking>;
  findById(id: number, client?: DbClient): Promise<BookingWithDetails | null>;
  findByIdForUpdate(id: number, client: DbClient): Promise<Booking | null>;
  listByUser(userId: number): Promise<BookingWithDetails[]>;
  listByEvent(eventId: number): Promise<BookingWithDetails[]>;
  countActiveByEvent(eventId: number): Promise<number>;
  updateStatus(id: number, status: BookingStatus, client: DbClient): Promise<Booking | null>;
}

const BOOKING_COLUMNS = `
  id, booking_reference, user_id, event_id, quantity, total_amount, status, created_at, updated_at
`;

function mapBooking(row: BookingRow): Booking {
  return {
    id: Number(row.id),
    bookingReference: row.booking_reference,
    userId: Number(row.user_id),
    eventId: Number(row.event_id),
    quantity: row.quantity,
    totalAmount: Number(row.total_amount),
    status: row.status,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapBookingDetail(row: BookingDetailRow): BookingWithDetails {
  return {
    ...mapBooking(row),
    eventCode: row.event_code,
    eventName: row.event_name,
    venue: row.venue,
    category: row.category,
    eventDate: new Date(row.event_date),
    ...(row.user_name !== undefined ? { userName: row.user_name } : {}),
    ...(row.user_email !== undefined ? { userEmail: row.user_email } : {}),
  };
}

export function createBookingRepository(db: DbClient): BookingRepository {
  return {
    async create(input: CreateBookingInput, client: DbClient): Promise<Booking> {
      const result = await client.query<BookingRow>(
        `INSERT INTO bookings (
           booking_reference, user_id, event_id, quantity, total_amount, status
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${BOOKING_COLUMNS}`,
        [
          input.bookingReference,
          input.userId,
          input.eventId,
          input.quantity,
          input.totalAmount,
          input.status ?? 'confirmed',
        ],
      );
      const row = result.rows[0];
      if (!row) {
        throw new Error('Failed to create booking');
      }
      return mapBooking(row);
    },

    async findById(id: number, client: DbClient = db): Promise<BookingWithDetails | null> {
      const result = await client.query<BookingDetailRow>(
        `SELECT b.id, b.booking_reference, b.user_id, b.event_id, b.quantity,
                b.total_amount, b.status, b.created_at, b.updated_at,
                e.event_code, e.name AS event_name, e.venue, e.category, e.event_date
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.id = $1`,
        [id],
      );
      const row = result.rows[0];
      return row ? mapBookingDetail(row) : null;
    },

    async findByIdForUpdate(id: number, client: DbClient): Promise<Booking | null> {
      const result = await client.query<BookingRow>(
        `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const row = result.rows[0];
      return row ? mapBooking(row) : null;
    },

    async listByUser(userId: number): Promise<BookingWithDetails[]> {
      const result = await db.query<BookingDetailRow>(
        `SELECT b.id, b.booking_reference, b.user_id, b.event_id, b.quantity,
                b.total_amount, b.status, b.created_at, b.updated_at,
                e.event_code, e.name AS event_name, e.venue, e.category, e.event_date
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.user_id = $1
         ORDER BY b.created_at DESC, b.id DESC`,
        [userId],
      );
      return result.rows.map(mapBookingDetail);
    },

    async listByEvent(eventId: number): Promise<BookingWithDetails[]> {
      const result = await db.query<BookingDetailRow>(
        `SELECT b.id, b.booking_reference, b.user_id, b.event_id, b.quantity,
                b.total_amount, b.status, b.created_at, b.updated_at,
                e.event_code, e.name AS event_name, e.venue, e.category, e.event_date,
                u.name AS user_name, u.email AS user_email
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         JOIN users u ON u.id = b.user_id
         WHERE b.event_id = $1
         ORDER BY b.created_at DESC, b.id DESC`,
        [eventId],
      );
      return result.rows.map(mapBookingDetail);
    },

    async countActiveByEvent(eventId: number): Promise<number> {
      const result = await db.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM bookings
         WHERE event_id = $1`,
        [eventId],
      );
      return Number(result.rows[0]?.count ?? '0');
    },

    async updateStatus(id: number, status: BookingStatus, client: DbClient): Promise<Booking | null> {
      const result = await client.query<BookingRow>(
        `UPDATE bookings
         SET status = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING ${BOOKING_COLUMNS}`,
        [status, id],
      );
      const row = result.rows[0];
      return row ? mapBooking(row) : null;
    },
  };
}
