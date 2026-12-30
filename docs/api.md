# API

Base URL (local): `http://localhost:4173`. Full contract: [`openapi.yaml`](../openapi.yaml).

## Authentication

`POST /auth/login` with `{ email, password }` returns a bearer token
(8-hour expiry). Send it as `Authorization: Bearer <token>`.
Seeded demo accounts (synthetic): `coordinator@example.org`,
`sofia.login@example.org` (worker), `family@example.org` (family) — all with
password `demo-password-123`.

## Roles

| Role | Can do |
| --- | --- |
| `coordinator` | Everything: clients, care plans, workers, schedules, assignment, alerts, incidents, invoicing, audit log |
| `worker` | See own visits; en-route, check-in/out, notes, report incidents |
| `client` / `family` | Portal view of their own linked client record only |

## Main endpoints

- `GET/POST /clients`, `GET/PATCH /clients/:id` — client records (paginated, filter by suburb/status/funding)
- `GET/POST /care-plans`, `GET /care-plans/reviews-due` — care plans and review reminders
- `GET/POST /workers`, `POST /workers/:id/unavailability`, `GET /workers/credentials/expiring`
- `POST /schedules`, `POST /schedules/:id/generate-visits` — recurring schedules, idempotent expansion
- `GET/POST /visits`, `GET /visits/:id`
- `GET /visits/:id/suggested-workers` — ranked suggestions with conflict reasons
- `POST /visits/:id/assign|unassign|en-route|check-in|check-out|cancel|notes`
- `GET /alerts`, `POST /alerts/sweep-missed`
- `GET/POST /incidents`, `PATCH /incidents/:id`
- `GET /portal/:clientId`, `GET /dashboard`, `GET /invoices/summary`
- `GET /audit-log`, `GET /notifications`

## Errors

Errors are JSON: `{ "error": { "code": "CONFLICT", "message": "...", "details": { ... } } }`.
Assignment conflicts return `409` with `details.conflicts[]` listing every
reason (double-booking, travel time, expired qualification/check,
unavailability) so a coordinator UI can explain the block.

## Pagination

List endpoints accept `page` and `pageSize` (max 100) and return
`{ data, page, pageSize, total, totalPages }`.
