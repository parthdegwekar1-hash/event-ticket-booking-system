import { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiError } from './api/client';
import { AdminPanel } from './components/AdminPanel';
import { AuthPanel } from './components/AuthPanel';
import { BookingsList } from './components/BookingsList';
import { EventList } from './components/EventList';
import type { AuthResponse, BookingItem, EventItem, User } from './types';

type Tab = 'events' | 'bookings' | 'admin';

const TOKEN_STORAGE_KEY = 'stagepass_token';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>('events');
  const [showAuth, setShowAuth] = useState(false);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadEvents = useCallback(async (search?: string) => {
    setEventsLoading(true);
    try {
      const res = await apiClient.listEvents(search);
      setEvents(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events');
    } finally {
      setEventsLoading(false);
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

  async function handleBook(eventId: number, quantity: number) {
    if (!token) {
      setShowAuth(true);
      return;
    }
    setError(null);
    try {
      const created = await apiClient.createBooking({ eventId, quantity }, token);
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
      await loadEvents();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create event');
    }
  }

  async function handleCancelEvent(eventId: number) {
    if (!token) return;
    setError(null);
    try {
      await apiClient.cancelEvent(eventId, token);
      setNotice('Event marked as cancelled.');
      await loadEvents();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to cancel event');
    }
  }

  async function handleDeleteEvent(eventId: number) {
    if (!token) return;
    setError(null);
    try {
      await apiClient.deleteEvent(eventId, token);
      setNotice('Event deleted.');
      await loadEvents();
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
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <h1>StagePass</h1>
          <span>Event Ticket Booking System</span>
        </div>

        <nav className="nav-tabs">
          <button
            type="button"
            className={`btn ${tab === 'events' ? 'btn-primary' : ''}`}
            onClick={() => setTab('events')}
          >
            Events
          </button>

          {user && (
            <button
              type="button"
              className={`btn ${tab === 'bookings' ? 'btn-primary' : ''}`}
              onClick={() => setTab('bookings')}
            >
              My Bookings ({bookings.length})
            </button>
          )}

          {user?.role === 'admin' && (
            <button
              type="button"
              className={`btn ${tab === 'admin' ? 'btn-primary' : ''}`}
              onClick={() => setTab('admin')}
            >
              Admin Console
            </button>
          )}

          {user ? (
            <>
              <span className="muted">
                {user.name} ({user.role})
              </span>
              <button type="button" className="btn" onClick={handleLogout}>
                Sign Out
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setShowAuth(true)}>
              Sign In
            </button>
          )}
        </nav>
      </header>

      {error && (
        <div className="banner banner-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="banner banner-success" role="status">
          <span>{notice}</span>
          <button type="button" className="btn" onClick={() => setNotice(null)}>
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
          onSearch={(term) => void loadEvents(term)}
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
          events={events}
          onCreateEvent={handleCreateEvent}
          onCancelEvent={handleCancelEvent}
          onDeleteEvent={handleDeleteEvent}
          onLoadEventBookings={handleLoadEventBookings}
        />
      )}
    </div>
  );
}
