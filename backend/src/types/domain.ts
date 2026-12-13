export type UserRole = 'user' | 'admin';

export type EventStatus = 'active' | 'cancelled';

/** A booking is confirmed as soon as it is created; the only other state is cancelled. */
export type BookingStatus = 'confirmed' | 'cancelled';

export interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface Event {
  id: number;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface Booking {
  id: number;
  bookingReference: string;
  userId: number;
  eventId: number;
  quantity: number;
  totalAmount: number;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingWithDetails extends Booking {
  eventCode: string;
  eventName: string;
  venue: string;
  category: string;
  eventDate: Date;
  userName?: string;
  userEmail?: string;
}

export interface AuthTokenPayload {
  userId: number;
  email: string;
  role: UserRole;
}
