# TASKS.md

# OutReach-Tracker — Implementation Checklist

## How to use this checklist

- Complete tasks in order unless a dependency requires otherwise.
- Inspect the existing scaffold before creating or moving files.
- Mark a task `[x]` only after implementation and verification.
- If a task is blocked, explain why in `REPORT.md`.
- Do not expand scope without approval.

## Phase 0 — Inspect Existing Scaffold

- [ ] Inspect root, `client/`, and `server/` package.json files.
- [ ] Identify existing server entry point and client entry point.
- [ ] Inspect existing routes, models, middleware, tests, and seed scripts.
- [ ] Identify installed dependencies and available npm scripts.
- [ ] Check current Git status and preserve existing work.
- [ ] Record the actual repository structure in `REPORT.md`.
- [ ] Identify any mismatch between existing code and `SPEC.md`.

**Exit criteria:** A concise map of the existing scaffold and a plan that reuses it. No unnecessary project reinitialization or dependency installation.

## Phase 1 — Backend Foundation

- [x] Confirm Express app and server startup wiring (successful startup awaits MongoDB; missing configuration fails clearly).
- [x] Configure environment variables using existing conventions (`dotenv`, `.env.example`).
- [x] Configure MongoDB connection.
- [x] Add/verify health endpoint.
- [x] Add centralized 404 and error handling.
- [x] Configure JSON parsing and CORS.
- [x] Verify successful server startup and live database connection.

## Phase 2 — Models and Authentication

- [x] Implement/verify User model and role values.
- [x] Implement/verify Agency model and stage values.
- [x] Add normalized website field and unique index.
- [x] Implement website normalization helper.
- [x] Implement password hashing and login.
- [x] Implement JWT authentication middleware.
- [x] Implement associate/lead role authorization guards.
- [x] Implement agency ownership authorization with Phase 3 agency operations.
- [x] Implement stateless logout and current-user endpoint.
- [x] Verify password hashes are never returned.
- [x] Re-run Phase 2 authentication and authorization tests (3 suites, 12 tests passed on 2026-12-21).

## Phase 3 — Agency CRUD and Authorization

- [x] Create agency with server-assigned owner.
- [x] List agencies with role-scoped query.
- [x] Read agency details with ownership enforcement.
- [x] Update permitted agency fields.
- [x] Delete agency with ownership enforcement.
- [x] Prevent mass assignment of owner, stage history, and system fields.
- [x] Handle duplicate website and database duplicate-key errors.
- [x] Verify associate cross-owner requests return 404.
- [x] Verify lead access across the team.
- [x] Run the full backend test suite (6 suites, 27 tests passed on 2026-12-21).

## Phase 4 — Pipeline and History

- [x] Implement valid stage transition endpoint.
- [x] Record previous stage, new stage, actor, and timestamp.
- [x] Make stage update and history append atomic.
- [x] Protect against concurrent transition inconsistencies.
- [x] Avoid history entries for same-stage updates.
- [x] Add ownership-scoped agency stage history endpoint.
- [ ] Implement pipeline UI and stage selector.
- [ ] Add drag-and-drop only if it can be implemented cleanly with the existing stack.
- [ ] Display agency stage history.

## Phase 5 — Notes and Follow-ups

- [x] Implement add-note endpoint.
- [x] Implement notes listing.
- [x] Record note author and timestamp.
- [x] Enforce agency access on note operations.
- [x] Implement follow-up date update.
- [x] Implement overdue endpoint.
- [x] Include overdue agencies from all stages.
- [x] Sort overdue records oldest first.
- [ ] Implement notes and overdue UI.
- [x] Run full backend suite and confirm prior CRUD, history, and legacy compatibility (7 suites, 46 tests passed on 2026-12-21).

## Phase 6 — CSV Import

- [x] Implement upload endpoint using existing upload middleware/dependency.
- [x] Enforce file type and size limits.
- [x] Parse with `csv-parse` if already installed.
- [x] Validate headers and individual rows.
- [x] Reuse website normalization from manual agency creation.
- [x] Detect duplicates in database and within the uploaded file.
- [x] Handle unique-index race conditions.
- [x] Assign owner according to authenticated role and documented policy.
- [x] Return row-level import results.
- [ ] Implement CSV upload and results UI.
- [x] Run the full backend suite (8 suites, 53 tests passed on 2026-12-21).

## Phase 7 — Search, Filters, and Dashboard

- [x] Search by agency name, website, contact name, and contact email (trimmed, case-insensitive, literal matching).
- [x] Filter by stage.
- [x] Filter by country.
- [x] Lead-only owner filter.
- [x] Ensure backend role scoping applies before/alongside filters.
- [x] Add pagination with pre-pagination total and bounded limit.
- [x] Validate supported sort field and direction.
- [x] Verify combined filters.
- [ ] Implement dashboard summary using real API data.

## Phase 8 — Frontend Completion

- [x] Login and logout flow.
- [x] Protected routes and role-aware navigation.
- [x] Agency list and detail screens.
- [x] Agency create/edit forms.
- [x] Pipeline view.
- [x] CSV import flow.
- [x] Notes interface.
- [x] Follow-up and overdue interface.
- [x] Loading, empty, error, and success states for agency management, pipeline, notes, and follow-up flows.
- [x] Responsive desktop, tablet, and mobile app shell, agency, pipeline, notes, and follow-up layouts.
- [x] Remove fabricated placeholder data from implemented production flows.

## Phase 9 — Seed Data and Tests

- [x] Seed two associates and one lead (verified in MongoDB: 2 associates, 1 lead).
- [x] Seed approximately 15 fictional agencies (15 created).
- [x] Include varied stages and follow-up dates (6 stages, 9 dated records).
- [x] Make seed script safe to rerun (second run created 0, skipped 15).
- [ ] Test authentication.
- [ ] Test associate/lead authorization.
- [ ] Test cross-owner 404 behavior.
- [ ] Test agency CRUD.
- [ ] Test stage history and same-stage behavior.
- [ ] Test CSV duplicate and invalid-row behavior.
- [ ] Test overdue inclusion and ordering.
- [ ] Run the full configured test suite.

## Phase 10 — Final Review and Submission

- [ ] Verify every acceptance criterion in `SPEC.md`.
- [ ] Review authorization on every agency child operation.
- [ ] Review input validation and upload restrictions.
- [ ] Review environment files and Git ignore rules.
- [ ] Remove unused code and dependencies introduced during development.
- [ ] Verify README commands against actual package scripts.
- [ ] Document development seed credentials.
- [ ] Record actual test results in `REPORT.md`.
- [ ] Confirm repository is ready to push.
- [ ] Prepare the required demonstration.

## Demonstration Flow

1. Sign in as an associate.
2. Create an agency or import a CSV.
3. Change an agency's stage and show its history.
4. Add a note and schedule a follow-up.
5. Sign in as the lead.
6. Show team-wide agencies and owner filtering.

## Definition of Done

A task is done only when the behavior exists, relevant validation and authorization are implemented, and the relevant verification has passed. Code generation alone is not completion.
