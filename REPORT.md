# REPORT.md

# OutReach-Tracker â€” Development Record

> Keep this file factual and concise. Record meaningful implementation work, important decisions, and debugging outcomes. Do not invent progress, prompts, commands, or test results.

## Project Status

**Status:** In progress  
**Frontend:** Existing React/Vite scaffold  
**Backend:** Existing Node.js/Express scaffold  
**Database:** Mongoose connection and live health check verified  
**Last updated:** 2026-12-21

## Existing Repository Baseline

Phase 0 audit completed 2026-12-21. Git status was clean before inspection.

- [x] Root package scripts inspected.
- [x] Client package scripts and dependencies inspected.
- [x] Server package scripts and dependencies inspected.
- [x] Server entry point checked (none present).
- [x] Client entry point identified.
- [x] Existing routes/models/middleware/tests/seed checked (directories empty).
- [x] Existing Git changes preserved (status clean).

**Actual structure and observations:**

Root has `package.json` (Jest, mongodb-memory-server, nodemon, supertest dev dependencies; no scripts), README, SPEC, TASKS, AI-LOG, and AI-REPORT. `client/package.json` uses React 19, React Router, Vite, and has dev/build/lint/preview scripts. Its entry is `client/src/main.jsx`; `App.jsx` and CSS remain the Vite starter. `server/package.json` includes Express 5, Mongoose, JWT, bcryptjs, dotenv, CORS, Multer, and csv-parse, but only a placeholder failing test script. `server/src`, `server/tests`, and `server/seed` are empty: no Express entry/config, routes, models, middleware, utilities, tests, or seed script. No dependencies were installed. `REPORT.md` existed as the project report template and was updated here.

Against `SPEC.md`, the stack dependencies are broadly available, but application behavior is absent: authentication and roles, agency CRUD/validation/ownership, website normalization and uniqueness, stage/history, notes, follow-ups, CSV import, search/filtering, required screens, seed data, and tests. The starter client does not yet meet the design direction. No runtime checks were run in this read-only audit.

Recommended next step: Phase 1, add the minimal Express app/startup and configuration using current dependencies, health endpoint, and centralized 404/error handling; then verify startup and database connection. Configure a real server test script as tests are introduced.

## Progress Summary

| Area | Status | Verification |
|---|---|---|
| Existing scaffold inspection | Complete | Read-only Phase 0 audit; no runtime checks |
| Backend foundation | Complete | `npm test` passed (3 tests); `npm start` connected and `/api/health` returned connected |
| Models and authentication | Complete | `npm test` passed (6 suites, 27 tests); Agency unique index confirmed in MongoDB |
| Agency CRUD and authorization | Complete | `npm test` passed (6 suites, 27 tests); live `normalizedWebsite_1` index is unique |
| Pipeline and history | Backend complete; UI not in scope | `npm test` passed (6 suites, 33 tests) |
| Notes and follow-ups | Backend complete; UI not in scope | `npm test` passed (7 suites, 46 tests) |
| CSV import | Backend complete; UI not in scope | `npm test` passed (8 suites, 53 tests) |
| Search and filtering | Backend complete; dashboard UI not in scope | `npm test -- --runInBand` passed (9 suites, 72 tests) |
| Frontend completion | Not started | Not run |
| Seed data and tests | Not started | Not run |
| Final review | Not started | Not run |

Update statuses only after verification.

### Session 2 â€” 2026-12-21

**Task / Phase:**  
Phase 1 â€” Backend Foundation

**Changes made:**  
Added an Express app with JSON parsing and CORS, a Mongoose connection helper, dotenv-backed server startup, `/api/health`, and centralized 404/error handlers. Added server start/dev/test scripts, `server/.env.example`, and three focused foundation tests. Updated the Phase 1 checklist for verified items.

**Important decision:**  
Server startup waits for MongoDB before listening; health returns 503 while disconnected so an unavailable database is visible.

**Commands and checks actually run:**
```text
npm test (first run in sandbox: loopback EACCES; rerun with loopback access: passed, 3 tests)
npm start (failed as expected: MONGODB_URI is required)
MongoMemoryServer.create() (no local binary; attempted 881 MB binary download, stopped)
```

**Result:**  
The app tests passed, covering disconnected health response, JSON parser/CORS behavior, and centralized 404. Startup wiring correctly rejects missing database configuration. Live successful startup, database connectivity, and connected health response remain unverified because no MongoDB instance was available. The memory-server binary download was stopped; no package was installed.

**Issue and investigation:**  
The first sandboxed Supertest run failed with `connect EACCES` on loopback; rerunning with approved loopback access passed. No service accepted connections on `127.0.0.1:27017`. The existing memory-server helper had no binary cached and tried to download a large binary, so the download was stopped.

**Fix and verification:**  
Adjusted the malformed JSON test to assert the returned error shape, since Express supplies its parser message for a 400 response. The full server test command then passed.

**Remaining work:**  
Provide an available MongoDB instance and verify successful `npm start`, database connectivity, and `/api/health` returning 200 before marking Phase 1 complete.

### Session 3 â€” 2026-12-21

**Task / Phase:**  
Phase 2 â€” User model and authentication/authorization

**Changes made:**  
Added the Mongoose User model, bearer-token login/me/logout routes, JWT authentication middleware, associate/lead role guards, and focused model/auth tests. Added JWT environment keys to `server/.env.example` and made centralized errors return safe messages. Updated the Phase 2 checklist for verified work.

**Important decision:**  
Authentication uses bearer tokens because the repository had no cookie storage. Logout tells the client to discard its token; it does not claim server-side revocation. `isActive` was added as a system-managed field so middleware can reject inactive accounts.

**Commands and checks actually run:**
```text
npm test (final run passed: 3 suites, 12 tests)
npm start (loaded .env; MongoDB connect failed with EACCES 127.0.0.1:27017)
```

**Result:**  
Login validation, bcrypt password checks, expiring JWT issuance, missing/invalid/expired token rejection, missing/inactive account rejection, safe `/me` response, role guards, stateless logout response, no signup route, model normalization/role validation, and generic error responses are covered. `npm test` passed 3 suites and 12 tests. A subsequent permitted `npm start` connected to MongoDB, listened on port 5000, and `/api/health` returned `{"status":"ok","database":"connected"}`. Agency ownership enforcement remains in Phase 3.

**Issue and investigation:**  
Review found that Mongoose's `select: false` on `isActive` would otherwise hide it from the auth lookup and cause active users to be rejected. The middleware query was changed to explicitly include `+isActive`, and a test asserts that projection. The first test run also emitted a Mongoose `validateSync()` deprecation warning; the model test now uses async validation. A later test caught that Express marks malformed JSON errors as exposable; the error handler was changed to return a generic 400 message for all thrown client errors.

**Fix and verification:**  
The auth projection and model validation test were corrected. The malformed JSON check then caught a parser detail leak; after removing pass-through of thrown error messages, the final `npm test` passed 3 suites and 12 tests.

**Remaining work:**  
Phase 2's Agency model/stage values and website normalization/index were outside the requested User/auth scope and remain unchecked. Phase 3 still needs agency ownership enforcement; no agency feature was added here.

### Session 4 â€” 2026-12-21

**Task / Phase:**  
Phase 2 verification review only

**Changes made:**  
Added an explicit assertion that a lead is denied the associate-only route. No product implementation code changed. Recorded the completed test result in `TASKS.md` and this review.

**Commands and checks actually run:**
```text
npm test (passed: 3 suites, 12 tests)
```

**Result:**  
Existing tests verify valid and invalid credentials, missing/invalid/expired JWTs, protected `/me` access, inactive/missing users, associate and lead allowed/denied role checks, role input not overriding the database role, safe user responses without `passwordHash`, and stateless logout messaging. Security review found no further product-code issue requiring a fix. Auth route tests mock the User database queries; they do not exercise login against a live user record.

**Remaining work:**  
Phase 2 and Phase 3 checks are now recorded in Session 5. No Phase 4 work was started.

### Session 6 â€” 2026-12-21

**Task / Phase:**  
Phase 3 â€” Agency model and CRUD APIs

**Changes made:**  
Added the Agency model, website normalizer, authenticated CRUD routes/controller, and agency/model tests. Mounted `/api/agencies`, added duplicate-key and Mongoose validation error responses, and documented the URL duplicate policy. No frontend, CSV, pipeline history, notes, or follow-up work was added.

**Important decision:**  
The normalized key ignores HTTP versus HTTPS, one leading `www.`, trailing slashes, and fragments; hostname casing is normalized. Path and query remain part of the key. Owner scoping is in MongoDB filters, with all non-lead roles restricted to their own owner ID.

**Commands and checks actually run:**
```text
npm test (final run passed: 6 suites, 27 tests)
MongoDB index inspection with Agency.init() (normalizedWebsite_1 found with unique: true)
```

**Result:**  
Tests cover create/default stage/server owner, lead ownership on create, associate/lead list and detail access, cross-associate 404 on read/update/delete, allowed lead update/delete, duplicate-key 409, invalid fields/URL/email/ID, protected field rejection, unauthenticated 401, model stage/email validation, normalization, and schema index declaration. The live database reports `normalizedWebsite_1` with `unique: true`.

**Issue and investigation:**  
The first test run found the create handler returned the pre-population variable rather than the populated document. The handler now returns the document returned by `populate()`; the test then passed. No auth code regression was found.

**Fix and verification:**  
After the response fix and additional lead/protected-field assertions, the complete backend suite passed: 6 suites, 27 tests.

**Remaining work:**  
Phase 4 stage transition/history, Phase 5 notes/follow-ups, CSV, search/filtering, and frontend work remain unimplemented.

### Session 7 â€” 2026-12-21

**Task / Phase:**  
Phase 4 â€” Pipeline management and stage history

**Changes made:**  
Added `stageHistory` subdocuments to Agency, atomic stage transition and ownership-scoped history handlers/routes, and tests for transition behavior, conflicts, and legacy documents. No frontend, notes, follow-ups, CSV, search, or drag-and-drop work was added.

**Important decision:**  
The transition first reads the scoped agency, then updates only if `_id`, owner scope, and the previously observed stage still match. The same MongoDB operation sets the new stage and pushes its audit entry, so a concurrent stale transition cannot append an incorrect `from` value. Existing documents without `stageHistory` are treated as empty history.

**Commands and checks actually run:**
```text
npm test (final run passed: 6 suites, 33 tests)
```

**Result:**  
The full backend suite passed. Tests cover associate and lead transitions, recorded `from`/`to`/actor/time, invalid/missing/same-stage requests, cross-associate 404, unauthenticated 401, blocked history updates, stale conditional-update conflict, legacy hydration, and prior CRUD/auth behavior.

**Issue and investigation:**  
None observed in Phase 4 verification.

**Fix and verification:**  
After adding the transition and legacy tests, `npm test` passed 6 suites and 33 tests.

**Remaining work:**  
The Phase 4 frontend pipeline/stage selector and visible history UI remain unchecked because frontend work was explicitly excluded. Phase 5 and later work remain untouched.

### Session 8 â€” 2026-12-21

**Task / Phase:**  
Phase 5 â€” Notes and follow-up management

**Changes made:**  
Added note and follow-up fields to Agency; added authenticated, ownership-scoped note add/list, follow-up update, and overdue handlers/routes. Extended tests for append-only notes, follow-up set/update/clear, overdue scoping/order, and legacy defaults. Existing agency update validation already rejects unsupported `notes` and `followUpDate` fields; tests now verify that guard. No frontend, CSV, search, analytics, or drag-and-drop work was added.

**Important decision:**  
Notes use `$push` so previous notes are preserved and the author comes only from `req.user`. Follow-up updates use a `$set` containing only `followUpDate`. Overdue uses a database `$lt` Date predicate and ascending sort without a stage filter, so null/missing dates do not match and every stage can appear.

**Commands and checks actually run:**
```text
npm test (final run passed: 7 suites, 46 tests)
```

**Result:**  
Tests cover trimmed/required/max-length note content, creator identity, note preservation and empty legacy notes, associate/lead access and cross-associate 404s, follow-up set/update/clear and invalid/extra input, overdue query scope and sort, empty overdue results, protected-field mutation rejection, 401 checks, and prior CRUD/stage/auth behavior. Legacy documents hydrate with empty notes/stage history and null follow-up date.

**Issue and investigation:**  
The first model test expected Mongoose's array default metadata to be a literal array. Mongoose stores it as a default function; the assertion was corrected to call that function, and legacy hydration separately verifies the resulting empty array. Review also found JavaScript normalizes impossible dates such as February 30; follow-up validation now checks strict ISO calendar dates/date-times before constructing the stored `Date`.

**Fix and verification:**  
After correcting the assertion and adding an impossible-date rejection case, `npm test` passed all 7 suites and 46 tests. Tests use mocked Agency query results for routes; legacy compatibility is verified through Mongoose hydration rather than a persisted old record.

**Remaining work:**  
The notes and overdue UI remains unchecked because frontend work was explicitly excluded. Phase 6 and later work remain untouched.

### Session 5 â€” 2026-12-21

**Task / Phase:**  
User seed setup inspection and focused implementation

**Changes made:**  
No existing seed script or seed package command was present. Added `server/seed/users.js`, the `npm run seed` script, development-only credentials/setup instructions in README, and seed tests. Authentication implementation was not modified.

**Important decision:**  
Seed uses the existing `connectDatabase` helper and User model, hashes each new password with `bcryptjs`, skips existing email addresses, and handles duplicate-key races. Existing users are left unchanged. The seed command was not run against the user's database.

**Commands and checks actually run:**
```text
npm test (passed: 4 suites, 14 tests)
node --check seed/users.js (passed)
```

**Result:**  
Tests verify the script prepares two associates and one lead, stores bcrypt hashes matching the documented development passwords, and skips existing accounts. No user records were created during this session.

**Remaining work:**  
From `server/`, run `npm run seed` to create the three development users in the configured database. Do not use these credentials in production. No Phase 3 work was started.

## Technical Decisions

| Decision | Reason | Date |
|---|---|---|
| Reuse existing React/Vite and Express scaffolds | Avoid unnecessary reinitialization and token/development overhead | Initial setup |
| Use the dependencies already installed where suitable | Keep the project small and avoid redundant packages | Initial setup |
| Enforce ownership in backend queries and operations | Frontend-only restrictions are not security | Pending implementation |
| Store stage transitions with the agency record initially | Appropriate for the expected small project scale | Pending implementation |

Add or amend decisions when implementation confirms the approach.

## Development Sessions

Add one entry for each meaningful session.

### Session 1 â€” [Date]

**Task / Phase:**  
[Task name and phase from TASKS.md]

**Changes made:**  
[Files and behavior changed.]

**Important decision:**  
[Decision and short reason, or None.]

**Commands and checks actually run:**
```text
[Exact commands]
```

**Result:**  
[Actual result, including failures.]

**Issue and investigation:**  
[Exact error/observed behavior, investigation, and confirmed root cause. Write None if no issue.]

**Fix and verification:**  
[Fix applied and the test/command used to verify it.]

**Remaining work:**  
[Next task or blocker.]

---

## Significant Issues

| Date | Issue | Confirmed root cause | Fix | Verification |
|---|---|---|---|---|
| â€” | No issues recorded yet | â€” | â€” | â€” |

## Test Results

Record actual results only.

| Test area | Result | Evidence / command |
|---|---|---|
| Authentication | Not run | â€” |
| Role authorization | Not run | â€” |
| Cross-owner 404 | Not run | â€” |
| Agency CRUD | Not run | â€” |
| Stage history | Not run | â€” |
| CSV import | Backend complete; UI not in scope | `npm test` passed (8 suites, 53 tests) |
| Follow-up ordering | Not run | â€” |
| Full test suite | Passed (9 suites, 72 tests) | `npm test -- --runInBand` |

## Known Limitations and Unverified Items

_List incomplete requirements, known bugs, and behavior that has not been tested._

- None recorded yet.

## Final Evaluation

Complete this section only at the end.

**Implemented features:**  
[Verified features.]

**Architecture:**  
[Actual client/server/database design.]

**Security and authorization:**  
[What was verified.]

**Testing:**  
[Actual test command and result.]

**Known limitations:**  
[Honest list.]

**Final status:**  
[In progress / Completed / Completed with limitations.]

## Learning Reflection

[Briefly describe the most important technical concepts learned, difficult problems, and what could be improved.]

## Phase 6 Session â€” 2026-12-21

**Changes:** Added authenticated `POST /api/agencies/import` using existing Multer and csv-parse dependencies, with a 5 MB limit, CSV MIME/extension checks, header/row validation, normalized URL duplicate handling, request-user ownership, safe row results, and temp-file cleanup. Added focused multipart import tests. No frontend or dependency changes.

**Verification:** `npm test` passed 8 suites and 53 tests. Tests cover success/counts, auth, missing/invalid/oversized files, bad/protected headers, malformed CSV, invalid/missing row values, database/file duplicates, duplicate-key races, both roles' ownership, and cleanup. Route tests mock Agency database operations; no CSV import was run against the live database.

**Investigation:** Initial test runs found a misplaced Multer error handler, a missing database-duplicate row in the expected error list, response-before-cleanup timing, and out-of-order row errors. These were corrected; final full suite passed. Phase 7 was not started. The CSV UI remains unimplemented by scope.

## Phase 7 — Search, filtering, and pagination

**Changes:** Extended `GET /api/agencies` with trimmed, case-insensitive literal search across name, website, contact name, and contact email; stage, exact case-insensitive country, and lead-only owner filters; validated pagination (default page 1/limit 10, limit maximum 100); and `createdAt` ascending/descending sorting. The route now returns `{ data, pagination: { total, page, limit, totalPages } }`. Filtering, count, sort, skip, and limit are performed through Mongoose queries. Associates remain scoped to their own records and ignore `owner` parameters. `/api/agencies/overdue` remains unchanged. No client consumer was found, and no frontend work was done.

**Verification:** `npm test -- --runInBand` passed 9 suites and 72 tests. Added focused tests for all search fields and regex escaping, empty search, stage/country/lead owner filters, associate scoping, invalid query values, combined filters, DB sorting/pagination, totals, and authentication. Existing tests for auth, CRUD, stage history, notes/follow-ups, overdue, and CSV import passed in the same run. The first sandbox run was blocked by Supertest loopback `EACCES`; the suite was rerun with loopback access. An initial test case serialized an object query value as a string; it was corrected to use repeated query parameters, which are rejected as a non-string.

**Remaining work:** Dashboard summary/UI and the frontend list consumer remain incomplete and outside this Phase 7 backend request. The current client has no agency-list consumer to align with the new response shape.

## Phase 8 — Frontend foundation and application shell

**Changes:** Replaced the Vite starter screen with a responsive application shell, neutral/lime CSS tokens, login page, overview empty/welcome state, React Router guards, profile/logout control, and lead-only team navigation. Added a small API client using the existing bearer-token API. Session restore calls `/api/auth/me`; login consumes the backend token and user; invalid/expired 401 responses clear the stored token. Logout discards local token state and calls the backend's stateless logout endpoint. Other app destinations show explicit not-yet-implemented states without mock data. API origin is configurable with `VITE_API_URL`, defaulting to `http://localhost:5000`.

**Verification:** In `client/`, `npm run lint` passed and `npm run build` passed. The first lint run found the configured Fast Refresh rule disallows exporting a hook beside a component; the hook/context were moved to `useAuth.js`. A subsequent build found a Windows case-insensitive import-name collision, resolved by using that distinct module name. Final lint and build both passed. No packages or backend files changed.

**Remaining work:** Agency list/detail, create/edit forms, pipeline, CSV import, notes, follow-ups/overdue, and live data states are not implemented in this phase. The backend API origin may need `VITE_API_URL` configured outside local development.

## Phase 9 — Agency management frontend

**Changes:** Added a real-data agencies table with search, stage/country filters, lead-only owner ID filter, page size and pagination, stage/follow-up display, and view/edit actions. Added create and edit forms that validate required fields, HTTP(S) website URLs, and email, submit only the five user-editable fields, and show loading/error/success feedback. Added an ownership-scoped, read-only detail view. The client uses `GET /api/agencies` (`{ data, pagination }`), `POST /api/agencies`, `PUT /api/agencies/:id`, and `GET /api/agencies/:id`; no backend changes or dependencies were made.

**Verification:** In `client/`, final `npm run lint` and `npm run build` both passed. Lint initially flagged synchronous effect state updates; loading state was moved to filter/page events and the detail notice now derives from router state. Build passed before and after that cleanup. No browser session or live API/database interaction was manually tested.

**Remaining work:** Pipeline, CSV import UI, notes, follow-up management, and overdue views remain incomplete. The lead owner control requires a user ObjectId because there is no backend user-directory endpoint. API origin remains configurable with `VITE_API_URL` (default `http://localhost:5000`).

## Phase 10 — Pipeline, notes, and follow-up frontend

**Changes:** Added a six-stage pipeline using server-scoped agency data and `PATCH /api/agencies/:id/stage`. Successful changes refresh the board; failed changes reload server state, and a stage is marked unconfirmed if neither mutation nor refresh can be confirmed. Agency details now render backend stage history and existing append-only notes, and add notes with `POST /api/agencies/:id/notes`. Follow-up dates can be set or cleared with `PATCH /api/agencies/:id/follow-up`; the Follow-ups route renders `GET /api/agencies/overdue` in backend order. No backend or dependency changes were made.

**Verification:** In `client/`, `npm run lint` passed and `npm run build` passed. No live API/browser flow was manually exercised. The UI displays author/actor IDs when those endpoints return IDs rather than populated user names.

**Remaining work:** CSV import UI and dashboard metrics remain incomplete. Client behavior with production API hosting and real multi-user data has not been manually verified.

## CSV import frontend

**Changes:** Added the authenticated `/import` page with `.csv` picker, selected filename/size, required header example, 5 MB client-side size guard, submit lock/loading state, and ability to select another file after completion. Uploads use `FormData` field `file`; the shared API client attaches the bearer token and leaves multipart `Content-Type` unset for the browser boundary. The page renders the backend `message`, `summary` counts, and row/reason errors. No CSV parsing, backend edits, dependencies, or fabricated results were added.

**Verification:** In `client/`, `npm run lint` passed and `npm run build` passed. No browser or live upload was manually tested.

**Remaining work:** No import-specific UI test suite is configured. The server remains responsible for MIME/type checks, CSV parsing, row validation, and duplicate handling.

## Dropdown styling polish

**Changes:** Applied a shared CSS treatment to native selects across agency filters and pipeline stage controls: custom chevron, neutral surface/border, lime focus ring, hover/disabled feedback, and coordinated option colors. No interaction behavior or dependencies changed.

**Verification:** No commands or browser checks were run for this styling-only request.

## Phase 12 — Final integration audit (read-only)

**Audit scope:** Read `AGENTS.md`, `SPEC.md`, `TASKS.md`, `REPORT.md`, and `AI-LOG.md`; inspected frontend API call sites, auth context/client, Express routes, controllers, middleware, CSV import service, and seed files. No application code, seed records, or dependencies were changed.

**Environment and seed check:** `server/seed/users.js` is the only seed script and creates users only. A read-only database count returned 3 users and 0 agencies; no user records or credentials were displayed. A sandboxed count attempt failed with `connect EACCES 127.0.0.1:27017`, then the same read-only check succeeded with local access. `npm start` connected to MongoDB and listened on port 5000; `GET /api/health` returned `{"status":"ok","database":"connected"}`. The launched server was stopped after the check. No browser automation tool was available.

**Commands and results:**
```text
server/: npm test — passed, 9 suites / 72 tests
client/: npm run lint — passed
client/: npm run build — passed (35 modules transformed)
server/: npm start — connected, listening on port 5000
GET http://127.0.0.1:5000/api/health — 200, database connected
Read-only MongoDB counts — 3 users, 0 agencies
```
The backend suite uses mocks for most route/database behavior; it is not a live CRUD/import integration run. No live agency mutations, CSV upload, or browser console/responsive inspection were performed.

**API contract audit:**

| Frontend flow | Backend contract | Finding |
|---|---|---|
| Login/session | `POST /api/auth/login` receives email/password and returns bearer token + safe user; `GET /api/auth/me` returns `{ user }` | Client matches; login role comes from server payload. 401 clears the persisted token. The backend suite covers missing, invalid, and expired tokens. |
| Logout | `POST /api/auth/logout` returns a stateless logout message | Client discards local token and makes no revocation claim; backend logout is intentionally not token revocation. |
| List/search | `GET /api/agencies` accepts search/stage/country/page/limit and lead-only owner; returns `{ data, pagination }` | Client matches and parses the paginated shape. Associate requests omit owner and server always scopes associates by authenticated owner. |
| Create/detail/update | `POST /api/agencies` and `PUT /api/agencies/:id` return `{ agency }`; `GET /api/agencies/:id` returns `{ agency }` | Client submits only the five editable fields and uses the backend’s PUT method. |
| Pipeline/history | `PATCH /api/agencies/:id/stage` accepts `{ stage }`, returns `{ agency }`; `GET .../:id/history` returns `{ history }` | Client matches. Backend transition is conditional on observed stage; UI reloads after failure and avoids presenting an unconfirmed stage as current. |
| Notes | `GET .../:id/notes` returns `{ notes }`; `POST .../:id/notes` accepts `{ content }` and returns `{ note }` | Client matches and appends the server-returned note without replacing prior history. |
| Follow-ups/overdue | `PATCH .../:id/follow-up` accepts `{ followUpDate: ISO date/datetime or null }` and returns `{ agency }`; `GET /api/agencies/overdue` returns `{ agencies }` | Client matches and preserves the backend overdue order. |
| CSV import | `POST /api/agencies/import`, multipart field `file`; returns `{ message, summary: { total, added, skipped, invalid }, errors: [{ row, reason }] }` | Client uses FormData and lets the browser set the boundary; summary and row reasons are rendered without parsing CSV client-side. |

**Security and authorization findings:** All `/api/agencies` routes are behind `requireAuth`; each agency read/write operation uses owner-scoped queries for associates, while leads use team-wide scope. Cross-associate ID access returns 404 in the reviewed handlers and is covered by backend tests. Login and `/me` use a safe-user allowlist; agency owner population selects name/email/role. Reviewed responses do not include `passwordHash` or JWT secrets. Normal agency input is allowlisted to name/website/country/contactName/contactEmail; stage, notes, follow-up, CSV protected columns, and owner are accepted only through their specific server-controlled operations. Client forms also omit owner, role, stageHistory, and normalizedWebsite. Lead owner filters validate IDs; associate owner parameters cannot change their scope. Import ownership is assigned from `req.user`. The bearer token is stored in localStorage, which remains accessible to same-origin JavaScript; this is a known token-storage trade-off, not an observed leak. Stateless logout does not revoke a copied token before expiry.

**UI/UX audit:** The client has `/login`, protected Overview, Agencies/list/create/detail/edit, Pipeline, Follow-ups/overdue, and CSV Import routes; Team overview is lead-gated. Implemented data pages include loading/error/empty states and relevant save/import feedback. Static code uses the shared neutral/lime token system and responsive CSS; no fabricated agency rows, pipeline data, import summaries, or overview metrics were found. The welcome and empty copy is static explanatory text. History/note authors render IDs because responses do not populate names. No browser was available, so visual overflow, keyboard navigation in a real browser, responsive breakpoints, and console errors could not be independently observed.

**Confirmed gaps and prioritized follow-up (no fixes applied):**

1. **P1 — Live browser/API verification remains open.** There are no agency records in the configured database and no browser automation tool here. Login against a real seeded user, associate/lead agency screens, actual CRUD/stage/note/follow-up/import flows, console errors, and mobile/overflow behavior were not manually exercised. Backend unit/integration tests passed but use mocked database behavior for most route cases.
2. **P2 — Missing user-facing delete action.** Backend `DELETE /api/agencies/:id` exists and is ownership-scoped, but the current agency table/detail UI exposes view/edit only; the SPEC says associates and leads can delete agencies.
3. **P2 — Historical actor names are unavailable to the UI.** History and note endpoints return raw `changedBy`/`createdBy` IDs rather than populated names; the UI displays those IDs, which is factual but less readable. A server-side populated response or safe client-side user directory would be needed to show names.
4. **P2 — Lead owner filtering requires a manually supplied user ObjectId.** No user-directory endpoint or owner picker data source exists. The current filter is correctly lead-only and works with a valid ID but is not discoverable from the UI.
5. **P2 — Dashboard summary is still absent.** The overview is a welcome/empty state and does not show a real-data summary; the Phase 7 dashboard checklist remains incomplete.
6. **P3 — Specification route naming differs from implementation.** `SPEC.md` lists `PATCH /api/agencies/:id` and `GET /api/follow-ups/overdue`; the implemented backend/frontend use `PUT /api/agencies/:id` and `GET /api/agencies/overdue`. The client and backend agree, and SPEC says to retain established route conventions, but documentation should be reconciled before external consumers rely on it.

**Audit conclusion:** The checked backend tests, client lint/build, server startup, and health check passed. Code-level auth/ownership and the API calls inspected are consistent. The items above remain unverified or incomplete; no remediation was started pending approval.

## Agency seed data

**Changes:** Added `server/seed/agencies.js` and the separate `npm run seed:agencies` command; preserved the existing `npm run seed` user command. The new script requires the two existing associate accounts, assigns 15 fictional `.example` agencies 8/7 between them, normalizes websites with the existing helper, skips existing normalized websites, catches duplicate-key races, and never updates or deletes existing records. README setup instructions now say to seed users first, then agencies.

**Commands and verification:**
```text
node --check seed/agencies.js — passed
npm run seed:agencies — 15 created, 0 existing; 15 total; associate one 8, associate two 7
npm run seed:agencies (second run) — 0 created, 15 existing; 15 total; associate one 8, associate two 7
Read-only MongoDB verification — 2 associates, 1 lead; 15 agencies and 15 distinct normalized websites; stage counts found 3, contacted 3, replied 3, call 2, client 2, lost 2; 9 agencies have follow-up dates
```
Two initial read-only aggregation attempts failed because PowerShell interpolated `$` operators in the inline Node command; a shell-safe read-only query then completed with the counts above. Existing records were not deleted or modified.

**Remaining work:** The rest of the Phase 9 test checklist was not run as part of this seed-data task.
