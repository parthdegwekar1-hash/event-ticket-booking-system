import { useState, type FormEvent } from 'react';
import type { BookingItem, EventItem } from '../types';

interface AdminPanelProps {
  events: EventItem[];
  onCreateEvent: (payload: {
    eventCode: string;
    name: string;
    description?: string;
    venue: string;
    eventDate: string;
    ticketPrice: number;
    totalSeats: number;
  }) => Promise<void>;
  onCancelEvent: (eventId: number) => Promise<void>;
  onDeleteEvent: (eventId: number) => Promise<void>;
  onLoadEventBookings: (eventId: number) => Promise<BookingItem[]>;
}

export function AdminPanel({
  events,
  onCreateEvent,
  onCancelEvent,
  onDeleteEvent,
  onLoadEventBookings,
}: AdminPanelProps) {
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [ticketPrice, setTicketPrice] = useState('25');
  const [totalSeats, setTotalSeats] = useState('50');
  const [selectedBookings, setSelectedBookings] = useState<{
    eventName: string;
    items: BookingItem[];
  } | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    await onCreateEvent({
      eventCode,
      name,
      description: description || undefined,
      venue,
      eventDate: new Date(eventDate).toISOString(),
      ticketPrice: Number(ticketPrice),
      totalSeats: Number(totalSeats),
    });
    setEventCode('');
    setName('');
    setDescription('');
    setVenue('');
    setEventDate('');
  }

  async function handleInspect(evt: EventItem) {
    const items = await onLoadEventBookings(evt.id);
    setSelectedBookings({ eventName: evt.name, items });
  }

  return (
    <div className="stack">
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Create New Event</h2>
        <form className="grid" onSubmit={handleCreate}>
          <label className="field">
            Event Code
            <input
              className="input"
              placeholder="EVT-2026"
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Event Name
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Venue
            <input
              className="input"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Date & Time
            <input
              className="input"
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Ticket Price ($)
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Total Seats
            <input
              className="input"
              type="number"
              min={1}
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
              required
            />
          </label>
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            Description
            <textarea
              className="textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div>
            <button type="submit" className="btn btn-primary">
              Publish Event
            </button>
          </div>
        </form>
      </section>

      <section className="card stack">
        <h2 style={{ margin: 0 }}>Manage Events</h2>
        {events.map((evt) => (
          <div key={evt.id} className="row" style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <div>
              <strong>{evt.name}</strong> <span className="muted">({evt.eventCode})</span>
              <div className="muted">
                {evt.availableSeats} / {evt.totalSeats} seats · {evt.status}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={() => handleInspect(evt)}>
                View Bookings
              </button>
              {evt.status === 'active' && (
                <button type="button" className="btn" onClick={() => onCancelEvent(evt.id)}>
                  Cancel Event
                </button>
              )}
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onDeleteEvent(evt.id)}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </section>

      {selectedBookings && (
        <section className="card stack">
          <div className="row">
            <h3 style={{ margin: 0 }}>Bookings for {selectedBookings.eventName}</h3>
            <button type="button" className="btn" onClick={() => setSelectedBookings(null)}>
              Close
            </button>
          </div>
          {selectedBookings.items.length === 0 ? (
            <p className="muted">No bookings yet.</p>
          ) : (
            selectedBookings.items.map((b) => (
              <div key={b.id} className="row">
                <span>
                  {b.bookingReference} — {b.userName ?? `User #${b.userId}`} ({b.userEmail ?? ''})
                </span>
                <span>
                  {b.quantity} seat(s) · ${b.totalAmount.toFixed(2)} · {b.status}
                </span>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}
