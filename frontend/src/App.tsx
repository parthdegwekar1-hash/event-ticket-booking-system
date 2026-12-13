import { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiError } from './api/client';
import { AdminPanel } from './components/AdminPanel';
import { AuthPanel } from './components/AuthPanel';
import { BookingsList } from './components/BookingsList';
import { EventList } from './components/EventList';
import type { AuthResponse, BookingItem, EventItem, EventSearchParams, User } from './types';

type Tab = 'events' | 'bookings' | 'admin';

const TOKEN_STORAGE_KEY = 'stagepass_token';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>('events');
  const [showAuth, setShowAuth] = useState(false);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [adminEvents, setAdminEvents] = useState<EventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadEvents = useCallback(async (filters?: EventSearchParams) => {
    setEventsLoading(true);
    try {
      const hasFilters = filters && Object.values(filters).some(Boolean);
      const res = hasFilters
        ? await apiClient.searchEvents(filters)
        : await apiClient.listEvents(false);
      setEvents(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events');
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const loadAdminEvents = useCallback(async () => {
    try {
      const res = await apiClient.listEvents(true);
      setAdminEvents(res.items);
    } catch {
      // ignore if not needed
    }
  }, []);

  const loadMyBookings = useCallback(async (authToken: string) => {
    setBookingsLoading(true);
    try {
      const res = await apiClient.listMyBookings(authToken);
      setBookings(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load bookings');
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setBookings([]);
      return;
    }

    if (!user) {
      apiClient
        .me(token)
        .then((res) => setUser(res.user))
        .catch(() => {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
        });
    }

    void loadMyBookings(token);
  }, [token, user, loadMyBookings]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadAdminEvents();
    }
  }, [user, loadAdminEvents]);

  function handleAuthSuccess(auth: AuthResponse) {
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
    setToken(auth.token);
    setUser(auth.user);
    setShowAuth(false);
    setError(null);
    setNotice(`Signed in as ${auth.user.name}`);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setBookings([]);
    setTab('events');
    setNotice('Signed out');
  }

  async function handleBook(eventId: number, tickets: number) {
    if (!token) {
      setShowAuth(true);
      return;
    }
    setError(null);
    try {
      const created = await apiClient.bookTickets(eventId, tickets, token);
      setNotice(`Booking confirmed! Reference: ${created.bookingReference}`);
      await Promise.all([loadEvents(), loadMyBookings(token)]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Booking failed');
    }
  }

  async function handleCancelBooking(bookingId: number) {
    if (!token) return;
    setError(null);
    try {
      await apiClient.cancelBooking(bookingId, token);
      setNotice('Booking cancelled and seats restored.');
      await Promise.all([loadEvents(), loadMyBookings(token)]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to cancel booking');
    }
  }

  async function handleCreateEvent(payload: Parameters<typeof apiClient.createEvent>[0]) {
    if (!token) return;
    setError(null);
    try {
      const created = await apiClient.createEvent(payload, token);
      setNotice(`Created event ${created.name}`);
      await Promise.all([loadEvents(), loadAdminEvents()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create event');
    }
  }

  async function handleUpdateEvent(
    eventId: number,
    payload: Parameters<typeof apiClient.updateEvent>[1],
  ) {
    if (!token) return;
    setError(null);
    try {
      const updated = await apiClient.updateEvent(eventId, payload, token);
      setNotice(`Updated event ${updated.name}`);
      await Promise.all([loadEvents(), loadAdminEvents()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update event');
    }
  }

  async function handleAddSeats(eventId: number, seats: number) {
    if (!token) return;
    setError(null);
    try {
      const updated = await apiClient.addSeats(eventId, seats, token);
      setNotice(`Added ${seats} seats to ${updated.name}`);
      await Promise.all([loadEvents(), loadAdminEvents()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to add seats');
    }
  }

  async function handleDeleteEvent(eventId: number) {
    if (!token) return;
    setError(null);
    try {
      await apiClient.deleteEvent(eventId, token);
      setNotice('Event deleted.');
      await Promise.all([loadEvents(), loadAdminEvents()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete event');
    }
  }

  async function handleLoadEventBookings(eventId: number) {
    if (!token) return [];
    const res = await apiClient.listEventBookings(eventId, token);
    return res.items;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-16">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">StagePass</h1>
          <span className="text-sm text-slate-500">Event Ticket Booking System</span>
        </div>

        <nav className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === 'events'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
            onClick={() => setTab('events')}
          >
            Events
          </button>

          {user && (
            <button
              type="button"
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'bookings'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              onClick={() => setTab('bookings')}
            >
              My Bookings ({bookings.length})
            </button>
          )}

          {user?.role === 'admin' && (
            <button
              type="button"
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'admin'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              onClick={() => setTab('admin')}
            >
              Admin Console
            </button>
          )}

          {user ? (
            <>
              <span className="px-2 text-sm text-slate-600">
                {user.name} ({user.role})
              </span>
              <button
                type="button"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={handleLogout}
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              onClick={() => setShowAuth(true)}
            >
              Sign In
            </button>
          )}
        </nav>
      </header>

      {error && (
        <div
          className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="rounded border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold"
            onClick={() => setError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div
          className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          <span>{notice}</span>
          <button
            type="button"
            className="rounded border border-emerald-200 bg-white px-2.5 py-1 text-xs font-semibold"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {showAuth && (
        <AuthPanel onSuccess={handleAuthSuccess} onCancel={() => setShowAuth(false)} />
      )}

      {tab === 'events' && (
        <EventList
          events={events}
          loading={eventsLoading}
          isAuthenticated={Boolean(token)}
          onSearch={(filters) => void loadEvents(filters)}
          onBook={handleBook}
          onRequireAuth={() => setShowAuth(true)}
        />
      )}

      {tab === 'bookings' && user && (
        <BookingsList
          bookings={bookings}
          loading={bookingsLoading}
          onCancelBooking={handleCancelBooking}
        />
      )}

      {tab === 'admin' && user?.role === 'admin' && (
        <AdminPanel
          events={adminEvents.length > 0 ? adminEvents : events}
          onCreateEvent={handleCreateEvent}
          onUpdateEvent={handleUpdateEvent}
          onAddSeats={handleAddSeats}
          onDeleteEvent={handleDeleteEvent}
          onLoadEventBookings={handleLoadEventBookings}
        />
      )}
    </div>
  );
}
