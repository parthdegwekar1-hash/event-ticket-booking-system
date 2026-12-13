import { useState, type FormEvent } from 'react';
import type { EventItem, EventSearchParams } from '../types';

interface EventListProps {
  events: EventItem[];
  loading: boolean;
  isAuthenticated: boolean;
  onSearch: (filters: EventSearchParams) => void;
  onBook: (eventId: number, tickets: number) => Promise<void>;
  onRequireAuth: () => void;
}

const CATEGORIES = ['', 'conference', 'concert', 'sports', 'theatre', 'workshop'];

export function EventList({
  events,
  loading,
  isAuthenticated,
  onSearch,
  onBook,
  onRequireAuth,
}: EventListProps) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [activeEventId, setActiveEventId] = useState<number | null>(null);
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    onSearch({
      q: q.trim() || undefined,
      category: category || undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
  }

  function handleResetFilters() {
    setQ('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    onSearch({});
  }

  async function handleConfirmBooking(eventId: number) {
    setSubmitting(true);
    try {
      await onBook(eventId, tickets);
      setActiveEventId(null);
      setTickets(1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6">
      <form
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        onSubmit={handleSearchSubmit}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
          <input
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 focus:border-indigo-500 focus:outline-none"
            placeholder="Search by name, venue, or code..."
            aria-label="Search events"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />

          <select
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize focus:border-indigo-500 focus:outline-none"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            {CATEGORIES.filter(Boolean).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={0}
            aria-label="Min price"
            placeholder="Min Price ($)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />

          <input
            type="number"
            min={0}
            aria-label="Max price"
            placeholder="Max Price ($)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:w-1/2">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>From</span>
            <input
              type="date"
              aria-label="Start date"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>To</span>
            <input
              type="date"
              aria-label="End date"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Loading upcoming events...</p>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No events match your filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((evt) => {
            const isBookingOpen = activeEventId === evt.id;
            const hasStarted = new Date(evt.eventDate).getTime() <= Date.now();
            const isSoldOut = evt.availableSeats <= 0;
            const isCancelled = evt.status !== 'active';
            const disabled = hasStarted || isSoldOut || isCancelled;

            return (
              <article
                key={evt.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-slate-500">
                      {evt.eventCode}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                        {evt.category}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          evt.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {evt.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{evt.name}</h3>
                    {evt.description && (
                      <p className="mt-1 text-sm text-slate-600">{evt.description}</p>
                    )}
                  </div>

                  <div className="space-y-0.5 text-sm text-slate-500">
                    <div>{evt.venue}</div>
                    <div>{new Date(evt.eventDate).toLocaleString()}</div>
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-bold text-slate-900">
                      ${evt.ticketPrice.toFixed(2)}
                    </span>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                      {evt.availableSeats} / {evt.totalSeats} seats left
                    </span>
                  </div>

                  {!isBookingOpen ? (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (!isAuthenticated) {
                          onRequireAuth();
                          return;
                        }
                        setActiveEventId(evt.id);
                        setTickets(1);
                      }}
                      className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      {isCancelled
                        ? 'Event Cancelled'
                        : hasStarted
                          ? 'Event Started'
                          : isSoldOut
                            ? 'Sold Out'
                            : 'Book Tickets'}
                    </button>
                  ) : (
                    <div className="space-y-3 rounded-xl bg-slate-50 p-3">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        Ticket Quantity
                        <input
                          type="number"
                          min={1}
                          max={Math.min(50, evt.availableSeats)}
                          value={tickets}
                          onChange={(e) => setTickets(Math.max(1, Number(e.target.value) || 1))}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </label>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-700">
                          Total: ${(evt.ticketPrice * tickets).toFixed(2)}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            onClick={() => setActiveEventId(null)}
                          >
                            Close
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleConfirmBooking(evt.id)}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {submitting ? 'Booking...' : 'Confirm Booking'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
