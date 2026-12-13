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
      login: vi.fn(),
      register: vi.fn(),
      me: vi.fn(),
      createBooking: vi.fn(),
      listMyBookings: vi.fn(),
      cancelBooking: vi.fn(),
      createEvent: vi.fn(),
      cancelEvent: vi.fn(),
      deleteEvent: vi.fn(),
      listEventBookings: vi.fn(),
    },
  };
});

const sampleEvent = {
  id: 1,
  eventCode: 'EVT-TECH-2026',
  name: 'Incubyte Craftsmanship Summit',
  description: 'Hands-on TDD workshop',
  venue: 'Bengaluru Convention Center',
  eventDate: '2026-12-30T10:00:00.000Z',
  ticketPrice: 50,
  totalSeats: 100,
  availableSeats: 25,
  status: 'active' as const,
};

describe('Event Ticket Booking UI', () => {
  it('renders events, signs in, books tickets, and cancels a booking', async () => {
    const confirmedBooking = {
      id: 11,
      bookingReference: 'BKG-9988AABB',
      userId: 1,
      eventId: 1,
      quantity: 2,
      totalAmount: 100,
      status: 'confirmed' as const,
      createdAt: '2026-12-13T10:00:00.000Z',
      eventCode: sampleEvent.eventCode,
      eventName: sampleEvent.name,
      venue: sampleEvent.venue,
      eventDate: sampleEvent.eventDate,
    };

    vi.mocked(apiClient.listEvents).mockResolvedValue({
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
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      token: 'fake-jwt',
    });
    vi.mocked(apiClient.listMyBookings)
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ items: [confirmedBooking] })
      .mockResolvedValueOnce({ items: [{ ...confirmedBooking, status: 'cancelled' }] });
    vi.mocked(apiClient.createBooking).mockResolvedValue(confirmedBooking);
    vi.mocked(apiClient.cancelBooking).mockResolvedValue({
      ...confirmedBooking,
      status: 'cancelled',
    });

    render(<App />);

    expect(await screen.findByText('Incubyte Craftsmanship Summit')).toBeInTheDocument();
    expect(screen.getByText(/25 \/ 100 seats left/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'Password123!' } });
    fireEvent.click(screen.getByRole('button', { name: /submit sign in/i }));

    expect(await screen.findByText('Signed in as Ada Lovelace')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /book tickets/i }));
    fireEvent.change(screen.getByLabelText(/ticket quantity/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(apiClient.createBooking).toHaveBeenCalledWith({ eventId: 1, quantity: 2 }, 'fake-jwt');
    });
    expect(await screen.findByText(/BKG-9988AABB/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /my bookings/i }));
    expect(await screen.findByText(/Ref: BKG-9988AABB/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    await waitFor(() => {
      expect(apiClient.cancelBooking).toHaveBeenCalledWith(11, 'fake-jwt');
    });
  });

  it('shows Admin Console when signed in as admin', async () => {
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
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      token: 'admin-jwt',
    });
    vi.mocked(apiClient.listMyBookings).mockResolvedValue({ items: [] });

    render(<App />);
    await screen.findByText('Incubyte Craftsmanship Summit');

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'admin@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'Admin123!' } });
    fireEvent.click(screen.getByRole('button', { name: /submit sign in/i }));

    const adminTab = await screen.findByRole('button', { name: /admin console/i });
    fireEvent.click(adminTab);

    expect(await screen.findByText('Create New Event')).toBeInTheDocument();
  });
});
