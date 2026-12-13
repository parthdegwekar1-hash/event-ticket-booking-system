export type UserRole = 'user' | 'admin';
export type EventStatus = 'active' | 'cancelled';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface EventItem {
  id: number;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
}

export interface EventSearchParams {
  q?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface BookingItem {
  id: number;
  bookingReference: string;
  userId: number;
  eventId: number;
  quantity: number;
  totalAmount: number;
  status: BookingStatus;
  createdAt: string;
  eventCode: string;
  eventName: string;
  venue: string;
  category: string;
  eventDate: string;
  userName?: string;
  userEmail?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface PaginatedEventsResponse {
  items: EventItem[];
  total: number;
  page: number;
  limit: number;
}
