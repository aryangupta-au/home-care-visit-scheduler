# Architecture

![Architecture diagram](../assets/architecture.svg)

## Layers

- **Domain services (`src/`)** — pure business rules with no HTTP or database
  dependencies: clients, care plans, workers, qualifications, recurrence,
  scheduling conflicts, visit state machine, matching, alerts, incidents,
  portal shaping and invoicing. Each service takes a `store` and an `actor`.
- **Store (`src/store.js`)** — an in-memory store behind a small interface
  (`insert`, `get`, `all`, `nextId`, injectable `now`). The PostgreSQL schema
  in `db/` mirrors the same collections, so a database adapter can replace
  the in-memory store without touching domain rules.
- **HTTP API (`src/app.js`)** — a dependency-free `node:http` router with
  JSON bodies, bearer-token authentication, role checks per route, pagination
  and consistent error shapes (`{ error: { code, message, details } }`).
- **Frontend (`frontend/`)** — React + TypeScript (Vite) source for the
  coordinator roster board, alerts, visit detail with worker suggestions,
  incident reporting and the family portal view.

## Key design decisions

1. **Rules before routes.** Assignment conflicts (double-booking, travel
   time, expired qualifications/checks, unavailability) live in
   `src/scheduling.js` and are unit-tested directly, then reused by the
   matching engine to explain *why* a worker is ineligible.
2. **Explicit state machine.** Visit statuses and legal transitions are a
   single table in `src/visits.js`; illegal moves return HTTP 422.
3. **Injectable clock.** The store carries `now()`, so late/missed detection
   is tested with fixed clocks instead of wall time.
4. **Recurrence is expanded, not magic.** A schedule (weekdays + start time +
   duration + date range) expands into concrete visits for a window;
   generation is idempotent, mirroring the `UNIQUE (schedule_id,
   scheduled_start)` constraint in PostgreSQL.
5. **Travel time from distance.** Suburb-level coordinates + haversine
   distance at a planning speed, plus a parking/entry buffer. Same-household
   back-to-back visits need no travel gap.
6. **Privacy by shaping.** The portal view is built by a dedicated function
   that only includes fields family/client roles may see (worker first name,
   no contact details, no other clients, no incident internals).

## Time handling note

Instants are stored in UTC. Recurring schedules expand their wall-clock start
time in UTC in this demo; a production build would expand in the provider
timezone (`Australia/Melbourne`) with a timezone database so daylight-saving
transitions keep 09:00 visits at 09:00 local. This is a known, documented
limitation of the portfolio version.
