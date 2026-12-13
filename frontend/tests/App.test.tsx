import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { apiClient } from '../src/api/client';

vi.mock('../src/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api/client')>();
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      listEvents: vi.fn(),
      searchEvents: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      me: vi.fn(),
      bookTickets: vi.fn(),
      listMyBookings: vi.fn(),
      cancelBooking: vi.fn(),
      createEvent: vi.fn(),
      updateEvent: vi.fn(),
      addSeats: vi.fn(),
      deleteEvent: vi.fn(),
      listEventBookings: vi.fn(),
    },
  };
});

const futureDate = new Date(Date.now() + 7 * 86_400_000).toISOString();
const pastDate = new Date(Date.now() - 86_400_000).toISOString();

const sampleEvent = {
  id: 1,
  eventCode: 'EVT-TECH-2026',
  name: 'Incubyte Craftsmanship Summit',
  description: 'Hands-on TDD workshop',
  venue: 'Bengaluru Convention Center',
  category: 'conference',
  eventDate: futureDate,
  ticketPrice: 50,
  totalSeats: 100,
  availableSeats: 25,
  status: 'active' as const,
};

const startedEvent = {
  ...sampleEvent,
  id: 2,
  eventCode: 'EVT-PAST-2026',
  name: 'Yesterday Concert',
  category: 'concert',
  eventDate: pastDate,
};

describe('Event Ticket Booking UI', () => {
  it('renders events, filters by category, books tickets, disables started events, and cancels bookings', async () => {
    const confirmedBooking = {
      id: 11,
      bookingReference: 'BKG-9988AABB',
      userId: 1,
      eventId: 1,
      quantity: 2,
      totalAmount: 100,
      status: 'confirmed' as const,
      createdAt: new Date().toISOString(),
      eventCode: sampleEvent.eventCode,
      eventName: sampleEvent.name,
      venue: sampleEvent.venue,
      category: sampleEvent.category,
      eventDate: sampleEvent.eventDate,
    };

    vi.mocked(apiClient.listEvents).mockResolvedValue({
      items: [sampleEvent, startedEvent],
      total: 2,
      page: 1,
      limit: 20,
    });
    vi.mocked(apiClient.searchEvents).mockResolvedValue({
      items: [sampleEvent],
      total: 1,
      page: 1,
      limit: 20,
    });
    vi.mocked(apiClient.login).mockResolvedValue({
      user: {
        id: 1,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'user',
        createdAt: new Date().toISOString(),
      },
      token: 'fake-jwt',
    });
    vi.mocked(apiClient.listMyBookings)
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ items: [confirmedBooking] });
    vi.mocked(apiClient.bookTickets).mockResolvedValue(confirmedBooking);
    vi.mocked(apiClient.cancelBooking).mockResolvedValue({
      ...confirmedBooking,
      status: 'cancelled',
    });

    render(<App />);

    expect(await screen.findByText('Incubyte Craftsmanship Summit')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/filter by category/i), {
      target: { value: 'conference' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));
    await waitFor(() => {
      expect(apiClient.searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'conference' }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'Password123!' } });
    fireEvent.click(screen.getByRole('button', { name: /submit sign in/i }));

    expect(await screen.findByText('Signed in as Ada Lovelace')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /book tickets/i }));
    fireEvent.change(screen.getByLabelText(/ticket quantity/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(apiClient.bookTickets).toHaveBeenCalledWith(1, 2, 'fake-jwt');
    });
    expect(await screen.findByText(/BKG-9988AABB/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /my bookings/i }));
    expect(await screen.findByText(/Ref: BKG-9988AABB/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    await waitFor(() => {
      expect(apiClient.cancelBooking).toHaveBeenCalledWith(11, 'fake-jwt');
    });
  });

  it('supports Admin Console edit event and add seats', async () => {
    vi.mocked(apiClient.listEvents).mockResolvedValue({
      items: [sampleEvent],
      total: 1,
      page: 1,
      limit: 20,
    });
    vi.mocked(apiClient.login).mockResolvedValue({
      user: {
        id: 2,
        name: 'Root Admin',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: new Date().toISOString(),
      },
      token: 'admin-jwt',
    });
    vi.mocked(apiClient.listMyBookings).mockResolvedValue({ items: [] });
    vi.mocked(apiClient.addSeats).mockResolvedValue({
      ...sampleEvent,
      totalSeats: 150,
      availableSeats: 75,
    });
    vi.mocked(apiClient.updateEvent).mockResolvedValue({
      ...sampleEvent,
      venue: 'Updated Arena',
    });

    render(<App />);
    await screen.findByText('Incubyte Craftsmanship Summit');

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'admin@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'Admin123!' } });
    fireEvent.click(screen.getByRole('button', { name: /submit sign in/i }));

    fireEvent.click(await screen.findByRole('button', { name: /admin console/i }));
    expect(await screen.findByText('Create New Event')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/add seats for EVT-TECH-2026/i), {
      target: { value: '50' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^add seats$/i }));
    await waitFor(() => {
      expect(apiClient.addSeats).toHaveBeenCalledWith(1, 50, 'admin-jwt');
    });

    fireEvent.click(screen.getByRole('button', { name: /^edit$/i }));
    fireEvent.change(screen.getByLabelText(/edit event venue/i), {
      target: { value: 'Updated Arena' },
    });
    fireEvent.change(screen.getByLabelText(/edit total seats/i), {
      target: { value: '120' },
    });
    fireEvent.change(screen.getByLabelText(/edit event code/i), {
      target: { value: 'EVT-TECH-2027' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(apiClient.updateEvent).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          venue: 'Updated Arena',
          totalSeats: 120,
          eventCode: 'EVT-TECH-2027',
          eventDate: expect.any(String),
        }),
        'admin-jwt',
      );
    });
  });
});
