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
- [ ] Verify successful server startup and live database connection (blocked: no MongoDB instance available; memory-server binary download was stopped).

## Phase 2 — Models and Authentication

- [ ] Implement/verify User model and role values.
- [ ] Implement/verify Agency model and stage values.
- [ ] Add normalized website field and unique index.
- [ ] Implement website normalization helper.
- [ ] Implement password hashing and login.
- [ ] Implement JWT authentication middleware.
- [ ] Implement role/ownership authorization.
- [ ] Implement logout and current-user endpoint.
- [ ] Verify password hashes are never returned.

## Phase 3 — Agency CRUD and Authorization

- [ ] Create agency with server-assigned owner.
- [ ] List agencies with role-scoped query.
- [ ] Read agency details with ownership enforcement.
- [ ] Update permitted agency fields.
- [ ] Delete agency with ownership enforcement.
- [ ] Prevent mass assignment of owner, stage history, and system fields.
- [ ] Handle duplicate website and database duplicate-key errors.
- [ ] Verify associate cross-owner requests return 404.
- [ ] Verify lead access across the team.

## Phase 4 — Pipeline and History

- [ ] Implement valid stage transition endpoint.
- [ ] Record previous stage, new stage, actor, and timestamp.
- [ ] Make stage update and history append atomic.
- [ ] Protect against concurrent transition inconsistencies.
- [ ] Avoid history entries for same-stage updates.
- [ ] Implement pipeline UI and stage selector.
- [ ] Add drag-and-drop only if it can be implemented cleanly with the existing stack.
- [ ] Display agency stage history.

## Phase 5 — Notes and Follow-ups

- [ ] Implement add-note endpoint.
- [ ] Implement notes listing.
- [ ] Record note author and timestamp.
- [ ] Enforce agency access on note operations.
- [ ] Implement follow-up date update.
- [ ] Implement overdue endpoint.
- [ ] Include overdue agencies from all stages.
- [ ] Sort overdue records oldest first.
- [ ] Implement notes and overdue UI.

## Phase 6 — CSV Import

- [ ] Implement upload endpoint using existing upload middleware/dependency.
- [ ] Enforce file type and size limits.
- [ ] Parse with `csv-parse` if already installed.
- [ ] Validate headers and individual rows.
- [ ] Reuse website normalization from manual agency creation.
- [ ] Detect duplicates in database and within the uploaded file.
- [ ] Handle unique-index race conditions.
- [ ] Assign owner according to authenticated role and documented policy.
- [ ] Return row-level import results.
- [ ] Implement CSV upload and results UI.

## Phase 7 — Search, Filters, and Dashboard

- [ ] Search by agency name.
- [ ] Filter by stage.
- [ ] Filter by country.
- [ ] Lead-only owner filter.
- [ ] Ensure backend role scoping applies before/alongside filters.
- [ ] Add pagination if required by the list.
- [ ] Implement dashboard summary using real API data.
- [ ] Verify combined filters.

## Phase 8 — Frontend Completion

- [ ] Login and logout flow.
- [ ] Protected routes and role-aware navigation.
- [ ] Agency list and detail screens.
- [ ] Agency create/edit forms.
- [ ] Pipeline view.
- [ ] CSV import flow.
- [ ] Notes interface.
- [ ] Follow-up and overdue interface.
- [ ] Loading, empty, error, and success states.
- [ ] Responsive desktop, tablet, and mobile layouts.
- [ ] Remove placeholder data from production flows.

## Phase 9 — Seed Data and Tests

- [ ] Seed two associates and one lead.
- [ ] Seed approximately 15 fictional agencies.
- [ ] Include varied stages and follow-up dates.
- [ ] Make seed script safe to rerun.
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
