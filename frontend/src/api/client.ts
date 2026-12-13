import type {
  AuthResponse,
  BookingItem,
  EventItem,
  PaginatedEventsResponse,
  User,
} from '../types';

const API_BASE = '/api/v1';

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

  listEvents(search?: string) {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return requestJson<PaginatedEventsResponse>(`/events${query}`);
  },

  createEvent(
    payload: {
      eventCode: string;
      name: string;
      description?: string;
      venue: string;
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

  cancelEvent(eventId: number, token: string) {
    return requestJson<EventItem>(
      `/events/${eventId}`,
      { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) },
      token,
    );
  },

  deleteEvent(eventId: number, token: string) {
    return requestJson<void>(`/events/${eventId}`, { method: 'DELETE' }, token);
  },

  createBooking(payload: { eventId: number; quantity: number }, token: string) {
    return requestJson<BookingItem>(
      '/bookings',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  listMyBookings(token: string) {
    return requestJson<{ items: BookingItem[] }>('/bookings/me', {}, token);
  },

  cancelBooking(bookingId: number, token: string) {
    return requestJson<BookingItem>(`/bookings/${bookingId}/cancel`, { method: 'PATCH' }, token);
  },

  listEventBookings(eventId: number, token: string) {
    return requestJson<{ items: BookingItem[] }>(`/events/${eventId}/bookings`, {}, token);
  },
};
