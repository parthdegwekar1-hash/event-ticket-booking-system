import { useState, type FormEvent } from 'react';
import type { EventItem } from '../types';

interface EventListProps {
  events: EventItem[];
  loading: boolean;
  isAuthenticated: boolean;
  onSearch: (term: string) => void;
  onBook: (eventId: number, quantity: number) => Promise<void>;
  onRequireAuth: () => void;
}

export function EventList({
  events,
  loading,
  isAuthenticated,
  onSearch,
  onBook,
  onRequireAuth,
}: EventListProps) {
  const [searchInput, setSearchInput] = useState('');
  const [activeEventId, setActiveEventId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    onSearch(searchInput.trim());
  }

  async function handleConfirmBooking(eventId: number) {
    setSubmitting(true);
    try {
      await onBook(eventId, quantity);
      setActiveEventId(null);
      setQuantity(1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <form className="search-bar" onSubmit={handleSearchSubmit}>
        <input
          className="input"
          placeholder="Search events by name, venue, or code..."
          aria-label="Search events"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      {loading ? (
        <p className="muted">Loading events...</p>
      ) : events.length === 0 ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            No events match your search.
          </p>
        </div>
      ) : (
        <div className="grid">
          {events.map((evt) => {
            const isBookingOpen = activeEventId === evt.id;
            const soldOut = evt.availableSeats <= 0 || evt.status !== 'active';

            return (
              <article key={evt.id} className="card stack">
                <div className="row">
                  <span className="muted">{evt.eventCode}</span>
                  <span className={`badge badge-${evt.status}`}>{evt.status}</span>
                </div>

                <div>
                  <h3 style={{ margin: '0 0 4px' }}>{evt.name}</h3>
                  {evt.description && (
                    <p className="muted" style={{ margin: 0 }}>
                      {evt.description}
                    </p>
                  )}
                </div>

                <div className="muted">
                  <div>{evt.venue}</div>
                  <div>{new Date(evt.eventDate).toLocaleString()}</div>
                </div>

                <div className="row">
                  <span className="price">${evt.ticketPrice.toFixed(2)}</span>
                  <span className="badge badge-seats">
                    {evt.availableSeats} / {evt.totalSeats} seats left
                  </span>
                </div>

                {!isBookingOpen ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={soldOut}
                    onClick={() => {
                      if (!isAuthenticated) {
                        onRequireAuth();
                        return;
                      }
                      setActiveEventId(evt.id);
                      setQuantity(1);
                    }}
                  >
                    {evt.status !== 'active'
                      ? 'Event Cancelled'
                      : evt.availableSeats === 0
                        ? 'Sold Out'
                        : 'Book Tickets'}
                  </button>
                ) : (
                  <div className="stack" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                    <label className="field">
                      Ticket Quantity
                      <input
                        className="input"
                        type="number"
                        min={1}
                        max={Math.min(50, evt.availableSeats)}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </label>
                    <div className="row">
                      <span className="muted">
                        Total: ${(evt.ticketPrice * quantity).toFixed(2)}
                      </span>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setActiveEventId(null)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={submitting}
                          onClick={() => handleConfirmBooking(evt.id)}
                        >
                          {submitting ? 'Booking...' : 'Confirm Booking'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
