# Event Ticket Booking System (StagePass)

Full-stack TypeScript **Event Ticket Booking System** built with TDD using **Node.js**, **Express 5**, **PostgreSQL 18**, **Vitest**, and **React + Vite**.

## Project Structure

```text
event-ticket-booking-system/
├── .env.example
├── backend/
│   ├── database/schema.sql        # Idempotent PostgreSQL DDL
│   ├── src/
│   │   ├── config/env.ts          # Environment configuration loader
│   │   ├── db/                    # Pool, transaction runner, migrate & seed
│   │   ├── middleware/            # JWT auth, role guard, Zod validation, error mapper
│   │   ├── repositories/          # PostgreSQL data access layer
│   │   ├── routes/                # REST endpoints under /api/v1
│   │   ├── services/              # Business logic & transactional booking rules
│   │   ├── types/domain.ts        # Shared domain interfaces
│   │   ├── utils/                 # Errors, Zod schemas, bcrypt/JWT/booking helpers
│   │   ├── app.ts                 # Express app factory
│   │   └── server.ts              # HTTP entrypoint
│   └── tests/
│       ├── unit/                  # Unit & Supertest route tests
│       └── integration/           # Real PostgreSQL concurrency & transaction tests
└── frontend/
    ├── src/
    │   ├── api/client.ts          # Typed REST API client
    │   ├── components/            # AuthPanel, EventList, BookingsList, AdminPanel
    │   ├── App.tsx
    │   └── styles.css
    └── tests/App.test.tsx         # Vitest + React Testing Library UI tests
```

## Prerequisites (Windows / Local PostgreSQL 18)

* **Node.js** 22+ / 24+
* **PostgreSQL 18** running locally on `localhost:5432`

> Note for Windows PowerShell: if `npm` scripts are blocked by PowerShell execution policy, invoke `npm.cmd` instead of `npm`. If `C:` is low on disk space, point `TEMP`, `TMP`, and `npm_config_cache` to `E:\`.

## Setup

1. **Configure `.env`** at the repository root (copy from `.env.example` if needed) and set your real PostgreSQL password and a strong `JWT_SECRET`:

   ```env
   PORT=5000
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=your_postgres_password
   POSTGRES_DB=event_booking
   DATABASE_URL=postgresql://postgres:your_postgres_password@localhost:5432/event_booking
   JWT_SECRET=your_long_random_secret
   ```

2. **Create the PostgreSQL database** (if not created yet):

   ```sql
   CREATE DATABASE event_booking;
   ```

3. **Install dependencies & initialize the database:**

   ```powershell
   cd backend
   npm.cmd install
   npm.cmd run db:migrate
   npm.cmd run db:seed
   ```

   Seeded demo accounts (from `backend/src/db/seed.ts`):
   * Admin: `admin@example.com` / `Admin123!`
   * User: `user@example.com` / `User123!`

4. **Install frontend dependencies:**

   ```powershell
   cd ../frontend
   npm.cmd install
   ```

## Running Locally

* **Backend API** (`http://localhost:5000`):
  ```powershell
  cd backend
  npm.cmd run dev
  ```
* **Frontend UI** (`http://localhost:5173`, proxies `/api` to `localhost:5000`):
  ```powershell
  cd frontend
  npm.cmd run dev
  ```

## API Reference (`/api/v1`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | API and PostgreSQL health check |
| `POST` | `/api/v1/auth/register` | Public | Register a new user account |
| `POST` | `/api/v1/auth/login` | Public | Authenticate and receive JWT |
| `GET` | `/api/v1/auth/me` | Authenticated | Get current user profile |
| `GET` | `/api/v1/events` | Public | List events (`search`, `status`, `page`, `limit`) |
| `GET` | `/api/v1/events/:id` | Public | Get event details |
| `POST` | `/api/v1/events` | Admin | Create an event |
| `PATCH` | `/api/v1/events/:id` | Admin | Update event fields or cancel event |
| `DELETE` | `/api/v1/events/:id` | Admin | Delete event (blocked if bookings exist) |
| `GET` | `/api/v1/events/:id/bookings` | Admin | List all bookings for an event |
| `POST` | `/api/v1/bookings` | Authenticated | Atomically reserve seats & create booking |
| `GET` | `/api/v1/bookings/me` | Authenticated | List current user's bookings |
| `GET` | `/api/v1/bookings/:id` | Owner / Admin | Get booking details |
| `PATCH` | `/api/v1/bookings/:id/confirm` | Owner / Admin | Confirm a pending booking |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Owner / Admin | Cancel booking & restore `available_seats` |

## Testing

* **Backend unit & route tests** (no DB required):
  ```powershell
  cd backend
  npm.cmd run test:unit
  ```
* **Backend PostgreSQL integration & concurrency tests** (requires valid `.env` DB credentials):
  ```powershell
  cd backend
  $env:RUN_DB_TESTS="true"
  npm.cmd run test:integration
  ```
* **Frontend tests & production build:**
  ```powershell
  cd frontend
  npm.cmd test
  npm.cmd run build
  ```
