# Home Care Visit Scheduler

![Home Care Visit Scheduler](assets/banner.svg)

A company-style portfolio project modelling the day-to-day operations of an
Australian home-care (community care) provider: clients and care plans,
support workers with qualifications and screening checks, recurring visit
schedules, roster assignment with conflict/travel-time/qualification rules,
visit check-in and check-out, late and missed visit alerts, incident
reporting, a family/client portal view, and invoicing-ready visit summaries.

> **Honest scope:** this is a portfolio demonstration built with **synthetic
> data only**. It is not a real care product, holds no real client or health
> information, and must not be used for real care records. Rates, people and
> suburbs are invented examples. There are no users, customers or performance
> claims attached to it.

![Coordinator roster board mockup](assets/roster-mockup.svg)

## Features

- **Clients & care plans** — funding type (Home Care Package, CHSP, private,
  NDIS), package level, preferences (e.g. language), emergency contact,
  goals, services with frequency/duration, review-due reminders.
- **Support workers** — qualifications and mandatory checks (police check,
  first aid/CPR) with expiry dates, languages, home suburb, weekly hour cap,
  unavailability blocks, expiring-credential warnings.
- **Recurring schedules** — e.g. personal care every Mon/Wed/Fri at 09:00,
  expanded into concrete visits for a date window, idempotently.
- **Roster assignment rules** — assignment is blocked (HTTP 409 with every
  reason listed) when it would double-book a worker, leave insufficient
  travel time between clients, use an expired qualification or check, clash
  with unavailability, or give a nursing visit to a non-nurse.
- **Worker matching** — ranked suggestions scoring continuity of care,
  preferred worker, language match, distance and weekly workload; ineligible
  workers are shown with their conflict reasons.
- **Visit lifecycle** — explicit state machine
  (`scheduled → assigned → en_route → in_progress → completed`, plus
  `cancelled`/`missed`), early check-in window, late check-in flagging,
  visit notes and task completion.
- **Alerts** — late visits, missed visits (with a sweep that marks them),
  unassigned visits starting within 24 hours, overdue check-outs and
  expiring credentials, all computed against an explicit clock.
- **Incident reporting** — category/severity, coordinator escalation for
  high/critical reports, follow-up notes and closure workflow.
- **Family/client portal** — upcoming visits with the worker's first name,
  care goals and recent visit history, with worker contact details and other
  clients deliberately excluded.
- **Invoicing-ready summaries** — completed visits grouped by client,
  billable time rounded up to 15 minutes at synthetic service rates.
- **Access control & audit** — scrypt-hashed passwords, bearer tokens with
  expiry, role-based access (coordinator/worker/client/family), append-only
  audit log and a notification outbox.

## Architecture

![Architecture diagram](assets/architecture.svg)

Layered design: pure domain services (`src/`) → store interface (in-memory
for the runnable demo, PostgreSQL schema in `db/` for production shape) →
dependency-free Node.js HTTP API → React + TypeScript frontend source.
See [docs/architecture.md](docs/architecture.md),
[docs/api.md](docs/api.md),
[docs/privacy-and-safety.md](docs/privacy-and-safety.md) and
[docs/testing.md](docs/testing.md).

## Tech stack

| Area | Technology |
| --- | --- |
| API | Node.js (built-in `node:http`, no runtime dependencies), REST, OpenAPI 3 |
| Frontend | React 18 + TypeScript + Vite (source in `frontend/`) |
| Database | PostgreSQL schema, migrations, indexes, synthetic seed (`db/`) |
| Auth | scrypt password hashing, opaque bearer tokens, RBAC |
| Testing | Node built-in test runner (`node:test`) |
| Delivery | Docker, Docker Compose, GitHub Actions CI |

## Setup

Requires Node.js 18 or newer. No dependency install is needed for the API.

```bash
npm test        # run the test suite
npm start       # API on http://localhost:4173 with synthetic seed data
```

Seeded demo logins (synthetic, password `demo-password-123` for all):
`coordinator@example.org`, `sofia.login@example.org` (worker),
`family@example.org` (family portal).

```bash
# Log in and list clients
curl -s -X POST localhost:4173/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"coordinator@example.org","password":"demo-password-123"}'
curl -s localhost:4173/clients -H 'Authorization: Bearer <token>'
curl -s localhost:4173/alerts -H 'Authorization: Bearer <token>'
```

Frontend (optional):

```bash
cd frontend && npm install && npm run dev
```

Docker (API + PostgreSQL):

```bash
docker compose up --build
```

## Testing

`npm test` runs the full suite (auth/RBAC, recurrence expansion, scheduling
conflicts and travel time, qualification/check expiry, visit state machine,
late/missed alerts with fixed clocks, matching, incidents, portal shaping,
invoicing, and end-to-end HTTP flows). See [docs/testing.md](docs/testing.md).

## Project structure

```text
src/          Domain services, store, auth/RBAC, HTTP API, seed data
tests/        node:test suites (unit + HTTP integration)
frontend/     React + TypeScript coordinator/portal UI source
db/           PostgreSQL schema, migrations, synthetic seed
docs/         Architecture, API, privacy & safety, testing
assets/       Original SVG banner, architecture diagram, roster mockup
openapi.yaml  API contract
```

## What I learned

- Rostering is a constraint problem, not a calendar problem: the interesting
  work is explaining *why* an assignment is unsafe (travel time, expired
  checks, double-booking) in a way a coordinator can act on.
- Continuity of care matters in home care, so matching scores past visits
  with the same client alongside distance and workload.
- Privacy is a data-shaping decision: the family portal is built from an
  allow-list of fields rather than filtering a coordinator record.
- Injectable clocks make time-based rules (late, missed, expiring) testable
  without flaky wall-clock tests.
- Recurrence expansion and idempotency need care: generating visits twice
  must never duplicate a roster.

## Limitations

- In-memory store for the demo; the PostgreSQL schema is provided but the
  API does not yet persist to it.
- Recurring schedules expand in UTC; production would expand in
  `Australia/Melbourne` local time across daylight-saving changes.
- Notifications are recorded to an outbox, not sent via SMS/email.
- No real compliance, security certification or clinical safety claim is
  made — see [docs/privacy-and-safety.md](docs/privacy-and-safety.md) for
  what a real deployment would require.

## Licence

MIT — see [LICENSE](LICENSE).
