import type { BookingItem } from '../types';

interface BookingsListProps {
  bookings: BookingItem[];
  loading: boolean;
  onCancelBooking: (bookingId: number) => Promise<void>;
}

export function BookingsList({ bookings, loading, onCancelBooking }: BookingsListProps) {
  if (loading) {
    return <p className="muted">Loading your bookings...</p>;
  }

  if (bookings.length === 0) {
    return (
      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          You have no ticket bookings yet.
        </p>
      </div>
    );
  }

  return (
    <div className="stack">
      {bookings.map((b) => (
        <article key={b.id} className="card row">
          <div className="stack" style={{ gap: 4 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <strong>{b.eventName}</strong>
              <span className={`badge badge-${b.status}`}>{b.status}</span>
            </div>
            <span className="muted">
              Ref: {b.bookingReference} · {b.eventCode} · {b.venue}
            </span>
            <span className="muted">
              {b.quantity} ticket(s) · Total ${b.totalAmount.toFixed(2)} ·{' '}
              {new Date(b.eventDate).toLocaleString()}
            </span>
          </div>

          {b.status !== 'cancelled' && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onCancelBooking(b.id)}
            >
              Cancel Booking
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
