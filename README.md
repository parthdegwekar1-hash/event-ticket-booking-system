# Event Ticket Booking System (StagePass)

Full-stack TypeScript **Event Ticket Booking System** built using Test-Driven Development (TDD) with **Node.js**, **Express 5**, **PostgreSQL 18**, **Vitest**, **React**, **Vite**, and **Tailwind CSS**.

## Project Structure

```text
event-ticket-booking-system/
├── .env.example
├── prompts/
│   └── antigravity-session.jsonl  # Unedited AI session transcript (credentials redacted)
├── backend/
│   ├── database/schema.sql        # Idempotent PostgreSQL DDL
│   ├── src/
│   │   ├── config/env.ts          # Environment configuration loader
│   │   ├── db/                    # Pool, transaction runner, migrate & seed
│   │   ├── middleware/            # JWT auth, role guard, Zod validation, error mapper
│   │   ├── repositories/          # PostgreSQL data access layer
│   │   ├── routes/                # REST endpoints under /api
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
    │   └── styles.css             # Tailwind CSS v4 entrypoint
    └── tests/App.test.tsx         # Vitest + React Testing Library UI tests
```

## Core Features & Business Rules

* **Authentication & RBAC:** User registration (`POST /api/auth/register`) and login (`POST /api/auth/login`) with `bcryptjs` password hashing and JWT bearer authentication (`user` and `admin` roles).
* **Events & Search:** Unique `event_code` enforcement, `category` tagging (`conference`, `concert`, `sports`, `theatre`, `workshop`), upcoming events listing (`GET /api/events`), and multi-criteria search (`GET /api/events/search` by `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`).
* **Concurrency-Safe Ticket Booking:** `POST /api/events/:id/book` (`{ "tickets": 2 }`) runs inside a PostgreSQL transaction using row-level `SELECT ... FOR UPDATE` locking to prevent overselling under concurrent requests, rejects past/cancelled events, and computes `total_amount` from the event's ticket price at booking time.
* **Pre-Start Cancellation & Seat Restoration:** `POST /api/bookings/:id/cancel` ensures only the user who created the booking can cancel it, only before the event starts, prevents double cancellation, and atomically restores `available_seats`.
* **Admin Operations:** Create (`POST /api/events`), update (`PUT /api/events/:id`), delete (`DELETE /api/events/:id`), add seats (`POST /api/events/:id/add-seats` with `{ "seats": 50 }`), and inspect per-event bookings (`GET /api/events/:id/bookings`).

## Prerequisites (Windows / Local PostgreSQL 18)

* **Node.js** 22+ / 24+
* **PostgreSQL 18** running locally on `localhost:5432`

> **Windows PowerShell note:** If `npm` is blocked by PowerShell execution policy, use `npm.cmd`.

## Local Setup

1. **Configure `.env`** at the repository root (copy from `.env.example`):

   ```env
   PORT=5000
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=your_postgres_password
   POSTGRES_DB=event_booking
   DATABASE_URL=postgresql://postgres:your_postgres_password@localhost:5432/event_booking
   JWT_SECRET=your_long_random_secret
   ```

2. **Create the PostgreSQL databases:**

   ```sql
   CREATE DATABASE event_booking;
   CREATE DATABASE event_booking_test;
   ```

3. **Install dependencies, migrate schema, and seed demo data:**

   ```powershell
   cd backend
   npm.cmd install
   npm.cmd run db:migrate
   npm.cmd run db:seed
   ```

   Seeded demo accounts (`backend/src/db/seed.ts`):
   * **Admin:** `admin@example.com` / `Admin123!`
   * **User:** `user@example.com` / `User123!`

4. **Install frontend dependencies:**

   ```powershell
   cd ../frontend
   npm.cmd install
   ```

## Running Locally

* **Backend API (`http://localhost:5000`):**
  ```powershell
  cd backend
  npm.cmd run dev
  ```

* **Frontend SPA (`http://localhost:5173`, proxies `/api` to `localhost:5000`):**
  ```powershell
  cd frontend
  npm.cmd run dev
  ```

## API Reference (`/api`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API and PostgreSQL health check |
| `POST` | `/api/auth/register` | Public | Register a new user account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT |
| `GET` | `/api/auth/me` | Authenticated | Get current user profile |
| `GET` | `/api/events` | Public | List upcoming events (`includePast=true` for admin view) |
| `GET` | `/api/events/search` | Public | Filter by `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `GET` | `/api/events/:id` | Public | Get event details |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update event details or cancel event |
| `DELETE` | `/api/events/:id` | Admin | Delete event (blocked if bookings exist) |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats (`{ "seats": 50 }`) |
| `GET` | `/api/events/:id/bookings` | Admin | List all bookings for an event |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets (`{ "tickets": 2 }`) |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings |
| `GET` | `/api/bookings/:id` | Owner / Admin | Get booking details |
| `POST` | `/api/bookings/:id/confirm` | Owner / Admin | Confirm a pending booking |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel booking before event starts & restore seats |

### Design decisions worth noting
* **Why row locking:** booking reads and locks the event row (`SELECT ... FOR UPDATE`) inside a transaction, so two buyers can never both take the last seat. The integration test proves this with parallel requests.
* **Booking status:** only `confirmed` or `cancelled`, enforced by a PostgreSQL `CHECK` constraint as well as the TypeScript type.
* **Event browsing is public:** `GET /api/events`, `/search` and `/:id` do not require a login so visitors can browse before signing up. Every write action (create, update, delete, add seats, book, cancel, my bookings) requires a JWT. This is a deliberate UX choice; requiring a token on the read endpoints is a one-line change in `event.routes.ts`.
* **Delete vs cancel:** an event that already has bookings cannot be deleted (it would destroy booking history); admins cancel it instead.

## Test Report

### Backend Suite (`cd backend && npm.cmd run test:coverage` with `RUN_DB_TESTS=true`)
* **Test Files:** `7 passed (7)`
* **Tests:** `44 passed (44)`
  * Unit: validators, auth helpers, auth service, event service, booking service
  * Route tests (Supertest): every `/api` endpoint, role checks, invalid ticket counts (`0`, `-1`, `1.5`, `"two"` all return `400` without touching seats), and error-to-HTTP mapping
  * Integration (real PostgreSQL 18): 5 parallel booking requests for 3 seats -> exactly 3 confirmed and 2 `409 Conflict`; past-event booking rejected; `add-seats`; cancel restores seats; second cancel rejected with seats unchanged; DB constraint rejects any status other than `confirmed`/`cancelled`
* **Coverage (v8):** Statements `77.09%` · Branches `74.5%` · Functions `85.54%` · Lines `77.09%` (services `84%`, utils `97.7%`, routes `82.8%`)
* **Typecheck & Build:** `tsc --noEmit` and `tsc -p tsconfig.build.json` pass with 0 errors.

### Frontend Suite (`cd frontend && npm.cmd test && npm.cmd run build`)
* **Test Files:** `1 passed (1)`
* **Tests:** `2 passed (2)` (`tests/App.test.tsx`: category filtering, started-event button disablement, booking & cancellation flow, and Admin full edit-event & add-seats UI)
* **Typecheck & Production Build:** `tsc --noEmit` and `vite build` passed (`dist/assets/index-*.css` Tailwind bundle + JS bundle).

## Screenshots

> Add your screenshots of the running app under `docs/screenshots/` (for example `events-dashboard.png`, `my-bookings.png`, `admin-console.png`) and commit them before final submission:
> - `![Events Dashboard](docs/screenshots/events-dashboard.png)`
> - `![My Bookings](docs/screenshots/my-bookings.png)`
> - `![Admin Console](docs/screenshots/admin-console.png)`

## My AI Usage

### AI Tools Used
* **Google Antigravity** (agentic coding assistant in the IDE), using two models during the session:
  * **Gemini** for most of the initial build: schema fixes, backend, frontend, and the first round of fixes against the spec.
  * **Claude** for the final audit against the PDF and the last round of fixes (booking status restricted to confirmed/cancelled, removing the ticket cap, full admin edit form, double-cancel test, coverage report, doc comments).
* Commits are co-authored with the model that did the work (`Co-authored-by: Gemini` or `Co-authored-by: Claude`).

### How AI Was Used
1. **Architecture & Schema Review:** Inspected the starter files, identified invalid `<CodeBlock>` tags in `backend/database/schema.sql`, empty `backend/package.json`, and Windows PostgreSQL 18 connectivity setup.
2. **Test-Driven Development (Red-Green-Refactor):** Wrote failing unit, Supertest route, and PostgreSQL concurrency integration tests before implementing validators, repositories, services, and `/api/*` routes.
3. **Frontend Implementation:** Built the React + Vite + Tailwind CSS v4 SPA components (`EventList`, `AuthPanel`, `BookingsList`, `AdminPanel`) and React Testing Library tests.
4. **Requirement Auditing:** Compared the implementation against the assessment specification to catch missing items (`category`, `/api/events/search`, `PUT /api/events/:id`, `POST /api/events/:id/book`, `POST /api/events/:id/add-seats`, past-event booking/cancellation guards, Tailwind CSS, and `prompts/` export).

### Reflection
AI significantly accelerated boilerplate creation (repositories, Zod schemas, Express wiring, and React component scaffolding) and helped spot subtle edge cases such as row-level `FOR UPDATE` locking under concurrent requests and `C:` drive disk-space constraints during builds. Every generated endpoint, database rule, and UI flow was verified through unit tests, live PostgreSQL 18 integration tests, and TypeScript compilation rather than accepted blindly.
