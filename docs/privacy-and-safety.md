# Privacy and safety

> This is a portfolio demonstration. It uses **synthetic data only** and must
> not be used to store real client, worker or health records.

Home-care data is sensitive personal information under the Australian
*Privacy Act 1988* (Cth) and the Australian Privacy Principles. The design
choices below show how a production version would need to behave; they are
not a compliance certification.

## Design choices in this codebase

- **Data minimisation.** Clients carry suburb-level synthetic coordinates for
  travel planning, not street addresses. The portal view exposes only what a
  family member needs: who is coming (first name), when, and care goals.
- **Role-based access.** Coordinators, workers, clients and family members
  see different slices. Workers only see their own visits; family only their
  linked client. Checks run server-side on every route.
- **Credential hygiene.** Passwords are hashed with scrypt and per-user
  salts, compared in constant time, and never returned by the API or written
  to the audit log. Sessions are opaque random tokens with expiry.
- **Audit trail.** Every create/assign/check-in/incident action is recorded
  with actor, action and entity — without sensitive payloads — supporting
  accountability reviews.
- **Safety rules as code.** A worker with an expired police check, first-aid
  certificate or required qualification cannot be assigned, even by a
  coordinator through the API. Late and missed visits raise alerts rather
  than failing silently.
- **Incident escalation.** High/critical incidents immediately notify the
  coordinator queue.

## What a real deployment would additionally need

- Encryption in transit (TLS) and at rest, managed backups, and a tested
  restore process.
- Consent management, privacy collection notices, access/correction
  workflows, and a data-breach response plan.
- Stronger authentication (MFA for coordinators), rate limiting, and
  session revocation.
- Australian data residency, vendor due diligence, and alignment with the
  Aged Care Quality Standards and provider obligations.
- Retention and secure-disposal policies for care records.

None of those production controls are claimed here — the honest scope is a
working demonstration of the domain rules and access model.
