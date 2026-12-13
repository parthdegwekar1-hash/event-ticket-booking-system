import type { BookingItem } from '../types';

interface BookingsListProps {
  bookings: BookingItem[];
  loading: boolean;
  onCancelBooking: (bookingId: number) => Promise<void>;
}

export function BookingsList({ bookings, loading, onCancelBooking }: BookingsListProps) {
  if (loading) {
    return <p className="text-sm text-slate-500">Loading your bookings...</p>;
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-slate-500">You have no ticket bookings yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {bookings.map((b) => {
        const hasStarted = new Date(b.eventDate).getTime() <= Date.now();
        const canCancel = b.status !== 'cancelled' && !hasStarted;

        return (
          <article
            key={b.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-base text-slate-900">{b.eventName}</strong>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                  {b.category}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    b.status === 'confirmed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : b.status === 'cancelled'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {b.status}
                </span>
              </div>
              <p className="text-sm text-slate-500">
                Ref: {b.bookingReference} · {b.eventCode} · {b.venue}
              </p>
              <p className="text-sm text-slate-500">
                {b.quantity} ticket(s) · Total ${b.totalAmount.toFixed(2)} ·{' '}
                {new Date(b.eventDate).toLocaleString()}
              </p>
            </div>

            {canCancel && (
              <button
                type="button"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                onClick={() => onCancelBooking(b.id)}
              >
                Cancel Booking
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
