import type { DbClient } from '../db/pool.js';
import type { Event, EventStatus } from '../types/domain.js';

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  event_date: Date;
  ticket_price: string;
  total_seats: number;
  available_seats: number;
  status: EventStatus;
  created_at: Date;
  updated_at: Date;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  description?: string | null;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: number;
  totalSeats: number;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  description?: string | null;
  venue?: string;
  category?: string;
  eventDate?: Date;
  ticketPrice?: number;
  totalSeats?: number;
  availableSeats?: number;
  status?: EventStatus;
}

export interface ListEventsFilter {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
  status?: EventStatus;
  page: number;
  limit: number;
}

export interface PaginatedEvents {
  items: Event[];
  total: number;
  page: number;
  limit: number;
}

export interface EventRepository {
  list(filter: ListEventsFilter): Promise<PaginatedEvents>;
  findById(id: number, client?: DbClient): Promise<Event | null>;
  findByCode(eventCode: string): Promise<Event | null>;
  findByIdForUpdate(id: number, client: DbClient): Promise<Event | null>;
  create(input: CreateEventInput): Promise<Event>;
  update(id: number, input: UpdateEventInput, client?: DbClient): Promise<Event | null>;
  addSeats(id: number, seats: number): Promise<Event | null>;
  delete(id: number): Promise<boolean>;
  reserveSeats(id: number, quantity: number, client: DbClient): Promise<Event | null>;
  releaseSeats(id: number, quantity: number, client: DbClient): Promise<Event | null>;
}

const EVENT_COLUMNS = `
  id, event_code, name, description, venue, category, event_date,
  ticket_price, total_seats, available_seats, status, created_at, updated_at
`;

function mapEvent(row: EventRow): Event {
  return {
    id: Number(row.id),
    eventCode: row.event_code,
    name: row.name,
    description: row.description,
    venue: row.venue,
    category: row.category,
    eventDate: new Date(row.event_date),
    ticketPrice: Number(row.ticket_price),
    totalSeats: row.total_seats,
    availableSeats: row.available_seats,
    status: row.status,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function createEventRepository(db: DbClient): EventRepository {
  return {
    async list(filter: ListEventsFilter): Promise<PaginatedEvents> {
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (!filter.includePast) {
        conditions.push('event_date >= NOW()');
      }

      if (filter.status) {
        params.push(filter.status);
        conditions.push(`status = $${params.length}`);
      } else if (!filter.includePast) {
        conditions.push(`status = 'active'`);
      }

      if (filter.q) {
        params.push(`%${filter.q}%`);
        conditions.push(
          `(name ILIKE $${params.length} OR venue ILIKE $${params.length} OR event_code ILIKE $${params.length} OR category ILIKE $${params.length})`,
        );
      }

      if (filter.name) {
        params.push(`%${filter.name}%`);
        conditions.push(`name ILIKE $${params.length}`);
      }

      if (filter.venue) {
        params.push(`%${filter.venue}%`);
        conditions.push(`venue ILIKE $${params.length}`);
      }

      if (filter.category) {
        params.push(filter.category);
        conditions.push(`LOWER(category) = LOWER($${params.length})`);
      }

      if (filter.startDate) {
        params.push(filter.startDate);
        conditions.push(`event_date >= $${params.length}`);
      }

      if (filter.endDate) {
        params.push(filter.endDate);
        conditions.push(`event_date <= $${params.length}`);
      }

      if (filter.minPrice !== undefined) {
        params.push(filter.minPrice);
        conditions.push(`ticket_price >= $${params.length}`);
      }

      if (filter.maxPrice !== undefined) {
        params.push(filter.maxPrice);
        conditions.push(`ticket_price <= $${params.length}`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const countResult = await db.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM events ${whereClause}`,
        params,
      );
      const total = Number(countResult.rows[0]?.count ?? '0');

      const offset = (filter.page - 1) * filter.limit;
      const listParams = [...params, filter.limit, offset];
      const rowsResult = await db.query<EventRow>(
        `SELECT ${EVENT_COLUMNS}
         FROM events
         ${whereClause}
         ORDER BY event_date ASC, id ASC
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams,
      );

      return {
        items: rowsResult.rows.map(mapEvent),
        total,
        page: filter.page,
        limit: filter.limit,
      };
    },

    async findById(id: number, client: DbClient = db): Promise<Event | null> {
      const result = await client.query<EventRow>(
        `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`,
        [id],
      );
      const row = result.rows[0];
      return row ? mapEvent(row) : null;
    },

    async findByCode(eventCode: string): Promise<Event | null> {
      const result = await db.query<EventRow>(
        `SELECT ${EVENT_COLUMNS} FROM events WHERE event_code = $1`,
        [eventCode],
      );
      const row = result.rows[0];
      return row ? mapEvent(row) : null;
    },

    async findByIdForUpdate(id: number, client: DbClient): Promise<Event | null> {
      const result = await client.query<EventRow>(
        `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const row = result.rows[0];
      return row ? mapEvent(row) : null;
    },

    async create(input: CreateEventInput): Promise<Event> {
      const result = await db.query<EventRow>(
        `INSERT INTO events (
           event_code, name, description, venue, category, event_date,
           ticket_price, total_seats, available_seats
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
         RETURNING ${EVENT_COLUMNS}`,
        [
          input.eventCode,
          input.name,
          input.description ?? null,
          input.venue,
          input.category,
          input.eventDate,
          input.ticketPrice,
          input.totalSeats,
        ],
      );
      const row = result.rows[0];
      if (!row) {
        throw new Error('Failed to create event');
      }
      return mapEvent(row);
    },

    async update(id: number, input: UpdateEventInput, client: DbClient = db): Promise<Event | null> {
      const fieldMap: Array<[keyof UpdateEventInput, string]> = [
        ['eventCode', 'event_code'],
        ['name', 'name'],
        ['description', 'description'],
        ['venue', 'venue'],
        ['category', 'category'],
        ['eventDate', 'event_date'],
        ['ticketPrice', 'ticket_price'],
        ['totalSeats', 'total_seats'],
        ['availableSeats', 'available_seats'],
        ['status', 'status'],
      ];

      const sets: string[] = [];
      const params: unknown[] = [];

      for (const [prop, column] of fieldMap) {
        const value = input[prop];
        if (value !== undefined) {
          params.push(value);
          sets.push(`${column} = $${params.length}`);
        }
      }

      if (sets.length === 0) {
        return this.findById(id, client);
      }

      sets.push('updated_at = NOW()');
      params.push(id);

      const result = await client.query<EventRow>(
        `UPDATE events
         SET ${sets.join(', ')}
         WHERE id = $${params.length}
         RETURNING ${EVENT_COLUMNS}`,
        params,
      );
      const row = result.rows[0];
      return row ? mapEvent(row) : null;
    },

    async addSeats(id: number, seats: number): Promise<Event | null> {
      const result = await db.query<EventRow>(
        `UPDATE events
         SET total_seats = total_seats + $1,
             available_seats = available_seats + $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING ${EVENT_COLUMNS}`,
        [seats, id],
      );
      const row = result.rows[0];
      return row ? mapEvent(row) : null;
    },

    async delete(id: number): Promise<boolean> {
      const result = await db.query('DELETE FROM events WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    },

    async reserveSeats(id: number, quantity: number, client: DbClient): Promise<Event | null> {
      const result = await client.query<EventRow>(
        `UPDATE events
         SET available_seats = available_seats - $1, updated_at = NOW()
         WHERE id = $2 AND status = 'active' AND available_seats >= $1
         RETURNING ${EVENT_COLUMNS}`,
        [quantity, id],
      );
      const row = result.rows[0];
      return row ? mapEvent(row) : null;
    },

    async releaseSeats(id: number, quantity: number, client: DbClient): Promise<Event | null> {
      const result = await client.query<EventRow>(
        `UPDATE events
         SET available_seats = LEAST(total_seats, available_seats + $1), updated_at = NOW()
         WHERE id = $2
         RETURNING ${EVENT_COLUMNS}`,
        [quantity, id],
      );
      const row = result.rows[0];
      return row ? mapEvent(row) : null;
    },
  };
}
