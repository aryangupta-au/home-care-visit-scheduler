# Testing

Run everything with no installs:

```bash
npm test
```

The suite uses Node's built-in `node:test` runner (Node 18+) and covers:

- **Auth & RBAC** — scrypt hashing, login, token expiry, duplicate emails,
  family/worker visibility boundaries.
- **Clients, care plans, workers** — validation, funding types, derived
  qualifications, review-due windows, credential expiry listing.
- **Recurrence** — Mon/Wed/Fri expansion, start/end bounds, idempotent visit
  generation.
- **Scheduling rules** — double-booking, travel-time buffers between distant
  suburbs, expired qualification/police-check blocks, unavailability,
  back-to-back same-client visits, weekly hours, cancellation freeing a slot.
- **Visit lifecycle** — state-machine transitions, early/late check-in,
  check-out ordering, notes.
- **Alerts & matching** — late/missed/unassigned detection with fixed
  clocks, missed-visit sweep, worker ranking and ineligibility reasons.
- **Incidents, portal, invoicing** — escalation, lifecycle, portal data
  minimisation, 15-minute billable rounding, grouped summaries.
- **HTTP API** — real server on an ephemeral port: public health check, 401
  without a token, pagination, family portal permissions, full
  create→assign→check-in→check-out flow, 409 conflict payloads.

Time-based tests inject a fixed clock through the store (`now`), so results
do not depend on when the suite runs. The frontend is TypeScript source for
the coordinator/portal UI; it is not built in CI for this demo (run
`npm install && npm run build` inside `frontend/` to build it).
