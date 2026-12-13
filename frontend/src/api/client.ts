import type {
  AuthResponse,
  BookingItem,
  EventItem,
  EventSearchParams,
  PaginatedEventsResponse,
  User,
} from '../types';

const API_BASE = '/api';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new ApiError(response.status, data.error?.message ?? 'Request failed');
  }

  return data as T;
}

export const apiClient = {
  register(payload: { name: string; email: string; password: string }) {
    return requestJson<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me(token: string) {
    return requestJson<{ user: User }>('/auth/me', {}, token);
  },

  listEvents(includePast = false) {
    const query = includePast ? '?includePast=true' : '';
    return requestJson<PaginatedEventsResponse>(`/events${query}`);
  },

  searchEvents(filters: EventSearchParams) {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.category) params.set('category', filters.category);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.minPrice) params.set('minPrice', filters.minPrice);
    if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);

    const qs = params.toString();
    return requestJson<PaginatedEventsResponse>(qs ? `/events/search?${qs}` : '/events');
  },

  createEvent(
    payload: {
      eventCode: string;
      name: string;
      description?: string;
      venue: string;
      category: string;
      eventDate: string;
      ticketPrice: number;
      totalSeats: number;
    },
    token: string,
  ) {
    return requestJson<EventItem>(
      '/events',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  updateEvent(
    eventId: number,
    payload: Partial<{
      eventCode: string;
      name: string;
      description: string | null;
      venue: string;
      category: string;
      eventDate: string;
      ticketPrice: number;
      totalSeats: number;
      status: 'active' | 'cancelled';
    }>,
    token: string,
  ) {
    return requestJson<EventItem>(
      `/events/${eventId}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    );
  },

  addSeats(eventId: number, seats: number, token: string) {
    return requestJson<EventItem>(
      `/events/${eventId}/add-seats`,
      { method: 'POST', body: JSON.stringify({ seats }) },
      token,
    );
  },

  deleteEvent(eventId: number, token: string) {
    return requestJson<void>(`/events/${eventId}`, { method: 'DELETE' }, token);
  },

  bookTickets(eventId: number, tickets: number, token: string) {
    return requestJson<BookingItem>(
      `/events/${eventId}/book`,
      { method: 'POST', body: JSON.stringify({ tickets }) },
      token,
    );
  },

  listMyBookings(token: string) {
    return requestJson<{ items: BookingItem[] }>('/bookings/me', {}, token);
  },

  cancelBooking(bookingId: number, token: string) {
    return requestJson<BookingItem>(`/bookings/${bookingId}/cancel`, { method: 'POST' }, token);
  },

  listEventBookings(eventId: number, token: string) {
    return requestJson<{ items: BookingItem[] }>(`/events/${eventId}/bookings`, {}, token);
  },
};
