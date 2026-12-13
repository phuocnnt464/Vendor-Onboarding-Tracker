# Vendor Onboarding Tracker

A small web app that replaces the spreadsheet the Operations team uses to track vendors through five onboarding stages: **Contract Sent → Contract Signed → KYC Docs Received → KYC Verified → Active**.

Coordinators log in, see every vendor and how long it has been in its current stage, move vendors forward, and get an automatic, tamper-proof history of every change. Vendors that stay in one stage for more than 7 days are flagged as **stuck**.

## Quick start

Requires Node.js 20 or later.

```bash
git clone <repo-url>
cd vendor-onboarding-tracker
npm install                               # installs server and client (npm workspaces)
cp server/.env.example server/.env        # Windows: copy server\.env.example server\.env
npm run seed                              # creates server/data/app.db with sample data (the server also seeds an empty database on start)
npm run dev                               # API on :3001, client on :5173
```

Open http://localhost:5173 and sign in with one of the seeded coordinators:

| Username | Password |
|---|---|
| linh | linh123 |
| huy | huy123 |
| mai | mai123 |

| Command | Purpose |
|---|---|
| `npm run dev` | Run server and client in development mode |
| `npm run seed` | Drop and recreate the database with sample data |
| `npm test` | Run all tests |
| `npm run build && npm start` | Build the client and serve everything from port 3001 |

The current date is pinned to `2026-08-10` through `APP_NOW` in `server/.env`, so the seed data matches the example spreadsheet and the "stuck" flags look the same on every run. Remove that line to use the real clock. The client needs no `.env` file: it calls the API through the relative path `/api`, which Vite proxies to the server.

## Problems with the spreadsheet process

1. **Nobody knows how long a vendor has been stuck.** "Last Updated" is typed by hand, so it is often wrong or forgotten, and nothing warns the team when a vendor sits in one stage for weeks.
2. **There is no history, and edits can collide with many anonymus users.** Changing a cell overwrites the previous value. When data looks wrong, there is no way to tell who changed it, when, or from what. With three coordinators editing during the day, one person or anonymus user can silently overwrite another.
3. **Progress and condition are mixed together.** A vendor whose KYC was rejected looks identical to one that is simply waiting for review. The reason lives in a free-text Notes column that nobody can filter or count.

## How the solution addresses them

- **Time in stage is calculated, never typed.** The app records when a vendor enters its current stage. Days in stage and the stuck flag are computed from that. Stuck vendors are highlighted and sorted to the top of the list.
- **Immutable history.** Every change creates a row in `vendor_events` (who, when, previous value, new value, note). There is no API to edit or delete events, and database triggers reject any `UPDATE` or `DELETE` on that table. The history is visible in a side drawer for each vendor.
- **Stage and status are separate.** `stage` says where the vendor is in the process; `status` says what is going on inside that stage (`IN_PROGRESS`, `WAITING_ON_VENDOR`, `NEEDS_RESUBMISSION`). A rejected KYC is now a first-class, filterable state with a mandatory reason.
- **Protection against overwrites.** Each vendor has a `version`. An update based on stale data is rejected with `409 Conflict`, and the user is asked to reload instead of silently overwriting a colleague's change.

## Approach and technical decisions

**Stack.** Express + SQLite (`better-sqlite3`) on the server, React (Vite) + Ant Design on the client, Vitest + Supertest for tests. One language across the stack; SQLite needs no installation but still gives real transactions. Ant Design provides the table, tags, drawer, timeline and forms this app needs, so the time went into the workflow rather than CSS.

**Server structure: MVC with a service layer.** `routes → controllers → services → models`, plus a `domain` folder with pure business rules.

- `routes` declare paths and middleware.
- `controllers` read the request, validate input, call a service and return JSON.
- `services` orchestrate a use case and own the transaction.
- `models` are the only place that writes SQL.
- `domain` holds the workflow rules (allowed transitions, status rules, stuck calculation) as pure functions with no database or HTTP, so the most important logic can be unit-tested in milliseconds.

**Data model.**

```
users(id, username, name, password)
vendors(id, name, region, coordinator_id, stage, status, stage_entered_at, version)
vendor_events(id, vendor_id, event_type, from_value, to_value, changed_by, changed_at, note)
```

- A stage or status change updates `vendors` and inserts into `vendor_events` in **one transaction**, so the current state and its history can never disagree.
- `stage_entered_at` could be derived from the latest stage event, but it is stored on `vendors` to keep the list query simple. It is always written in the same transaction as the event.

**Workflow rules** (enforced on the server; the API also returns `allowedStages` and `allowedStatuses` per vendor so the UI only offers valid choices):

| From | Allowed next stage |
|---|---|
| Contract Sent | Contract Signed |
| Contract Signed | KYC Docs Received |
| KYC Docs Received | KYC Verified (blocked while status is `NEEDS_RESUBMISSION`) |
| KYC Verified | Active, or back to KYC Docs Received (note required) |
| Active | none (final stage) |

Changing stage resets status to `IN_PROGRESS`. `NEEDS_RESUBMISSION` is only valid at KYC Docs Received and requires a note.

**Stuck detection.** `daysInStage = floor((now − stage_entered_at) / 1 day)`. A vendor is stuck when it is not Active and `daysInStage > 7` (exactly 7 days is not stuck). `now` is passed into the function rather than read inside it, which makes the boundary testable and lets the demo date be pinned.

**Other decisions.**

- The person who made a change always comes from the session token on the server; a `changedBy` field in the request body is ignored.
- Optimistic locking: updates use `WHERE id = ? AND version = ?`; zero affected rows means someone else changed the vendor first.
- Errors use one JSON shape (`{ error: { code, message } }`) so the client handles them uniformly: 401 returns to login, 409 refreshes the data, 400 shows the message inside the form.

### API overview

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/login` | Sign in, receive a token |
| POST | `/api/logout` | Invalidate the token |
| GET | `/api/me` | Current user |
| GET | `/api/vendors` | Vendors with `daysInStage`, `isStuck`, allowed transitions |
| GET | `/api/vendors/:id/events` | Change history of one vendor |
| POST | `/api/vendors/:id/stage` | Change stage (`toStage`, `expectedVersion`, `note`) |
| POST | `/api/vendors/:id/status` | Change status (`toStatus`, `expectedVersion`, `note`) |

## Assumptions

- Vendors move one stage at a time; skipping stages is not allowed. Active is the final stage.
- A failed KYC review keeps the vendor at KYC Docs Received with status `NEEDS_RESUBMISSION` (reason required). The vendor cannot move to KYC Verified until the status is cleared after the documents are re-sent.
- Changing status does **not** reset the stuck timer. Operations needs to see how long a vendor has been at the KYC step regardless of how many times documents were rejected.
- The only backwards move allowed is KYC Verified → KYC Docs Received (for example, a problem found after approval), and it requires a note.
- The 7-day threshold applies to every stage.
- Any logged-in coordinator may update any vendor, not only the one assigned to them.
- Vendor creation is out of scope, so vendors come from seed data. The "Sales PIC adds a row" step is therefore not modelled.

## Shortcuts and trade-offs

- **Authentication is mocked.** Plain-text seeded passwords, tokens kept in server memory (restarting the server signs everyone out), no expiry, no HTTPS or rate limiting.
- **No pagination.** The list is fetched in one request and filtered on the client, which is fine for dozens of vendors.
- **No real-time updates.** Data reloads after each action, on the reload button and when the tab regains focus. Conflicts are still prevented by the `version` check.
- **SQLite** is chosen for zero setup. It is not suited to multiple server instances or heavy concurrent writes.
- **No automated UI tests**, and the manual scenarios below have not been run in a browser yet. Backend behaviour is covered by the automated tests.

## Tests

```bash
npm test        # 51 tests
```

| File | What it covers | Why |
|---|---|---|
| `server/tests/domain/vendorWorkflow.test.js` | Valid and invalid stage transitions, note required when moving back, `NEEDS_RESUBMISSION` rules, status reset on stage change | These rules are the heart of the business logic and the easiest to get wrong |
| `server/tests/domain/stuck.test.js` | 7 days is not stuck, 8 days is, Active is never stuck | Off-by-one errors are the classic bug in date arithmetic |
| `server/tests/api/vendorApi.test.js` | One stage change creates exactly one event with the right user and from/to values; a status change does not reset the stage timer; a stale `expectedVersion` returns 409 and writes no event | Verifies the history stays correct once routing, rules and the database are wired together |
| `server/tests/api/authApi.test.js` | Missing token returns 401; a spoofed `changedBy` in the body is ignored | History is only trustworthy if nobody can fake who made a change |

Domain tests need no database. API tests run against a fresh in-memory SQLite database per test, so they are fast, independent and never touch the demo data.

### Manual UI scenarios

1. Sign in as `huy`: the header shows Huy and the stuck vendors are listed first.
2. Open Company B: its status is Needs resubmission, moving to KYC Verified is blocked with an explanation, and the history shows earlier rejections.
3. Set Company B back to In progress, then move it to KYC Verified: the stuck flag disappears and the history gains new entries attributed to Huy.
4. Open the app in two browsers as `linh` and `mai` and change the same vendor: the second user gets a conflict message and the data reloads.

## Status

- **Completed:**
  - Express backend structured as `routes → controllers → services → models`, plus a pure `domain` layer. All 7 endpoints from the API overview, one consistent error format, stage/status changes and their history events written in a single transaction, and optimistic locking with `version` (409 on conflict).
  - Immutable history: there is no API to edit or delete events, and SQLite triggers reject any `UPDATE` or `DELETE` on `vendor_events`, so the guarantee also holds at the database level.
  - Mocked authentication with in-memory tokens; `changedBy` always comes from the token.
  - Seed data with 3 users and 7 vendors, each with a full history. The server seeds itself automatically when the database is empty.
  - React + Ant Design client: login, summary cards (click to filter), search and filter toolbar, vendor table with stuck rows highlighted, detail drawer with timeline, change-stage and change-status modals with notes required where the rules say so, handling of 400/401/409 and network errors, reload when the tab regains focus, and a responsive layout below 768px.
  - `server/` and `client/` are separate packages, each with its own `node_modules` and configuration.
  - 51 automated tests (domain and API), run with `npm test`.
- **Remaining:**
  - Automated UI tests.
  - The manual UI scenarios above have not been run in a browser yet (no browser was available while building).
- **What I would work on next:** see the list below.

## What I would improve with more time

- Per-stage stuck thresholds (for example, 5 days for KYC, 10 days for Contract Sent).
- Role-based permissions: Sales creates vendors, Compliance approves or rejects KYC directly, Ops activates.
- Automatic reminders (Slack or email) for stuck vendors.
- PostgreSQL, server-side pagination and filtering, and shared session storage once there are many vendors or multiple server instances.
- Reporting from `vendor_events`: average time per stage and number of KYC rejections.

## Project layout

```
package.json         npm workspaces and shared scripts
server/
  .env.example       PORT, APP_NOW, STUCK_THRESHOLD_DAYS
  routes/            authRoutes.js, vendorRoutes.js
  controllers/       authController.js, vendorController.js
  services/          vendorService.js
  models/            userModel.js, vendorModel.js, vendorEventModel.js
  domain/            vendorWorkflow.js, stuck.js
  middleware/        authMiddleware.js, errorHandler.js
  db/                schema.sql, connection.js, seed.js
  data/              app.db (created by npm run seed, not committed)
  tests/             domain/, api/
client/
  src/               api/, auth/, pages/, components/
```
