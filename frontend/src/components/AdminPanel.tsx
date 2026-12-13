import { useState, type FormEvent } from 'react';
import type { BookingItem, EventItem } from '../types';

interface AdminPanelProps {
  events: EventItem[];
  onCreateEvent: (payload: {
    eventCode: string;
    name: string;
    description?: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
    totalSeats: number;
  }) => Promise<void>;
  onUpdateEvent: (
    eventId: number,
    payload: {
      eventCode?: string;
      name?: string;
      description?: string | null;
      venue?: string;
      category?: string;
      eventDate?: string;
      ticketPrice?: number;
      totalSeats?: number;
      status?: 'active' | 'cancelled';
    },
  ) => Promise<void>;
  onAddSeats: (eventId: number, seats: number) => Promise<void>;
  onDeleteEvent: (eventId: number) => Promise<void>;
  onLoadEventBookings: (eventId: number) => Promise<BookingItem[]>;
}

const CATEGORIES = ['conference', 'concert', 'sports', 'theatre', 'workshop'];

function toLocalDatetimeInput(isoString: string): string {
  const date = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminPanel({
  events,
  onCreateEvent,
  onUpdateEvent,
  onAddSeats,
  onDeleteEvent,
  onLoadEventBookings,
}: AdminPanelProps) {
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('conference');
  const [eventDate, setEventDate] = useState('');
  const [ticketPrice, setTicketPrice] = useState('25');
  const [totalSeats, setTotalSeats] = useState('50');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editVenue, setEditVenue] = useState('');
  const [editCategory, setEditCategory] = useState('conference');
  const [editPrice, setEditPrice] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editSeats, setEditSeats] = useState('');

  const [seatInputs, setSeatInputs] = useState<Record<number, string>>({});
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
      category,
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

  function startEdit(evt: EventItem) {
    setEditingId(evt.id);
    setEditCode(evt.eventCode);
    setEditName(evt.name);
    setEditDescription(evt.description ?? '');
    setEditVenue(evt.venue);
    setEditCategory(evt.category);
    setEditPrice(String(evt.ticketPrice));
    setEditDate(toLocalDatetimeInput(evt.eventDate));
    setEditSeats(String(evt.totalSeats));
  }

  async function handleSaveEdit(eventId: number) {
    await onUpdateEvent(eventId, {
      eventCode: editCode,
      name: editName,
      description: editDescription || null,
      venue: editVenue,
      category: editCategory,
      eventDate: new Date(editDate).toISOString(),
      ticketPrice: Number(editPrice),
      totalSeats: Number(editSeats),
    });
    setEditingId(null);
  }

  async function handleAddSeatsSubmit(eventId: number) {
    const seats = Number(seatInputs[eventId] ?? '10');
    if (seats > 0) {
      await onAddSeats(eventId, seats);
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
    }
  }

  async function handleInspect(evt: EventItem) {
    const items = await onLoadEventBookings(evt.id);
    setSelectedBookings({ eventName: evt.name, items });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Create New Event</h2>
        <form className="grid grid-cols-1 gap-4 md:grid-cols-3" onSubmit={handleCreate}>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Event Code
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="EVT-2026"
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Event Name
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Category
            <select
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Venue
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Date & Time
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Ticket Price ($)
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="number"
              min={0}
              step="0.01"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
            Total Seats
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="number"
              min={1}
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 md:col-span-2">
            Description
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Publish Event
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Manage Events</h2>
        <div className="divide-y divide-slate-100">
          {events.map((evt) => (
            <div key={evt.id} className="space-y-3 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-slate-900">{evt.name}</strong>
                    <span className="font-mono text-xs text-slate-500">({evt.eventCode})</span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                      {evt.category}
                    </span>
                  </div>
                  <div className="text-sm text-slate-500">
                    {evt.availableSeats} / {evt.totalSeats} seats · ${evt.ticketPrice.toFixed(2)} ·{' '}
                    {evt.status}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      aria-label={`Add seats for ${evt.eventCode}`}
                      placeholder="+Seats"
                      value={seatInputs[evt.id] ?? ''}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({ ...prev, [evt.id]: e.target.value }))
                      }
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddSeatsSubmit(evt.id)}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Add Seats
                    </button>
                  </div>

                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => startEdit(evt)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => handleInspect(evt)}
                  >
                    Bookings
                  </button>
                  {evt.status === 'active' && (
                    <button
                      type="button"
                      className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      onClick={() => onUpdateEvent(evt.id, { status: 'cancelled' })}
                    >
                      Cancel Event
                    </button>
                  )}
                  <button
                    type="button"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    onClick={() => onDeleteEvent(evt.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {editingId === evt.id && (
                <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-5">
                  <input
                    aria-label="Edit event name"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                  <input
                    aria-label="Edit event venue"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    value={editVenue}
                    onChange={(e) => setEditVenue(e.target.value)}
                  />
                  <select
                    aria-label="Edit event category"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm capitalize"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    aria-label="Edit ticket price"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="datetime-local"
                      aria-label="Edit event date"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                    />
                  </div>
                  <input
                    aria-label="Edit event code"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                  />
                  <input
                    type="number"
                    min={1}
                    aria-label="Edit total seats"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    value={editSeats}
                    onChange={(e) => setEditSeats(e.target.value)}
                  />
                  <input
                    aria-label="Edit event description"
                    placeholder="Description"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm md:col-span-2"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(evt.id)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {selectedBookings && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              Bookings for {selectedBookings.eventName}
            </h3>
            <button
              type="button"
              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-600"
              onClick={() => setSelectedBookings(null)}
            >
              Close
            </button>
          </div>
          {selectedBookings.items.length === 0 ? (
            <p className="text-sm text-slate-500">No bookings yet.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {selectedBookings.items.map((b) => (
                <div key={b.id} className="flex flex-wrap justify-between border-t border-slate-100 pt-2">
                  <span>
                    {b.bookingReference} — {b.userName ?? `User #${b.userId}`} ({b.userEmail ?? ''})
                  </span>
                  <span className="font-medium">
                    {b.quantity} seat(s) · ${b.totalAmount.toFixed(2)} · {b.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
