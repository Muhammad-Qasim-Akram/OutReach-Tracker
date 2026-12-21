# SPEC.md

# OutReach-Tracker — Product Specification

## 1. Purpose

OutReach-Tracker is a small full-stack application for a team to record agencies they may contact, manage outreach progress, and keep track of follow-ups.

The repository already has a React/Vite client and an Express/Node server scaffold. Extend that scaffold rather than recreating it.

## 2. Users and Roles

There are two roles:

### Associate

An associate can:
- Sign in and sign out.
- View, create, update, and delete their own agency records.
- Change the stage of their own agencies.
- View the stage history of their own agencies.
- Add notes and set follow-up dates on their own agencies.
- Import agencies using CSV.
- Search and filter their own agencies.
- View their own overdue follow-ups.

An associate cannot:
- View or modify another associate's agency.
- Change an agency's owner through a normal agency request.
- View the full team pipeline or filter by another owner.

If an associate requests another associate's agency by ID, the API returns `404 Not Found`.

### Lead

A lead can:
- View and manage agencies across the team.
- See each agency's owner.
- Filter agencies by owner.
- View team-wide pipeline and overdue follow-ups.

The lead must not receive password hashes or other authentication secrets.

## 3. Agency Record

Required user-entered fields:

| Field | Requirement |
|---|---|
| `name` | Required, non-empty agency name |
| `website` | Required, valid website URL |
| `country` | Required |
| `contactName` | Required |
| `contactEmail` | Required, valid email |

System-managed fields:

| Field | Purpose |
|---|---|
| `owner` | Associate responsible for the record |
| `stage` | Current outreach stage |
| `stageHistory` | Audit trail of stage transitions |
| `notes` | Notes associated with the agency |
| `followUpDate` | Optional next follow-up date |
| `createdAt` / `updatedAt` | Timestamps |

The server assigns `owner` from the authenticated user when an associate creates a record. Do not trust an owner ID supplied by the client.

## 4. Website Duplicate Policy

Duplicate agencies are identified by a normalized website value and protected by a database unique index.

Implement and document one consistent normalization policy. At minimum:
- Trim whitespace.
- Parse and validate the URL.
- Normalize hostname casing.
- Remove a trailing slash where it does not change the intended URL identity.

Do not silently assume that `www` and non-`www`, HTTP and HTTPS, or different paths are identical. Make those equivalence rules explicit if adopted.

The unique database index is the final protection against concurrent duplicate inserts. Handle duplicate-key errors and return a useful response.

## 5. Pipeline

The pipeline stages are:

1. `found`
2. `contacted`
3. `replied`
4. `call`
5. `client`
6. `lost`

The UI may show human-readable labels, but the API and database use these stable values.

New agencies start in `found`.

A successful stage transition records:
- `from`: previous stage.
- `to`: new stage.
- `changedBy`: authenticated user ID.
- `changedAt`: server-generated timestamp.

Do not create a transition when the requested stage is already the current stage.

Updating the current stage and adding its history entry must be atomic. Prevent concurrent updates from recording an incorrect previous stage. History is system-managed and cannot be edited through a general agency update request.

## 6. Notes

Users can add a note to an agency they are authorized to access.

Each note records:
- Note text.
- Author user ID.
- Creation timestamp.

Notes are append-only for the initial version. Every note endpoint must enforce the same agency ownership rules as the agency itself.

## 7. Follow-ups and Overdue View

A user can set or update an optional follow-up date.

Store dates consistently (UTC) and display them in the browser's local timezone.

An agency is overdue when it has a follow-up date earlier than the current time. The overdue view includes all pipeline stages, including `client` and `lost`, because the assignment does not exclude any stage.

Sort overdue agencies by follow-up date ascending (oldest first).

Associates see only their own overdue agencies. Leads see the team's overdue agencies.

## 8. CSV Import

The application supports manual entry and CSV import. It does not scrape websites or automate LinkedIn.

Expected CSV columns:

```csv
name,website,country,contactName,contactEmail
Example Agency,https://example.com,Pakistan,Alex Smith,alex@example.com
```

Import behavior:
1. Validate the uploaded file type and size.
2. Parse CSV using the existing `csv-parse` dependency if it is installed.
3. Validate required headers.
4. Validate each row independently.
5. Normalize each website using the same policy as manual creation.
6. Skip duplicate websites, including duplicates already present in the database and repeated within the same file.
7. Skip invalid rows and report why.
8. Assign imported records to the authenticated associate. If lead imports are supported, define and enforce the owner-assignment behavior explicitly; do not infer it from client input.
9. Return a summary with total rows, added rows, skipped/duplicate rows, invalid rows, and row-level reasons.

A suggested response shape:

```json
{
  "total": 20,
  "added": 15,
  "skipped": 3,
  "invalid": 2,
  "errors": [
    { "row": 4, "reason": "Duplicate website" },
    { "row": 8, "reason": "Invalid contact email" }
  ]
}
```

Use the exact response contract consistently in backend and frontend. Do not claim all-or-nothing import behavior unless it is implemented.

## 9. Search and Filtering

Support:
- Search by agency name.
- Filter by pipeline stage.
- Filter by country.
- Filter by owner for leads only.

Search and filtering must be performed or constrained by the backend. An associate's query parameters must never allow access to another owner's records.

Use pagination if the current dataset/list implementation needs it; avoid returning an unbounded collection.

## 10. Required Screens and UI Behavior

The application should provide:
- Login.
- Dashboard.
- Agency list.
- Agency create/edit form.
- Agency details.
- Pipeline view.
- CSV import.
- Overdue follow-ups.

Design direction:
- Professional, minimal, responsive.
- Black/near-black, white/neutral, and lime accent.
- Clear typography, spacing, and hierarchy.
- Avoid excessive gradients, animation, and decorative effects.

Data-driven screens need loading, empty, error, and success states. Forms need clear validation feedback.

Do not introduce a new CSS framework or component library unless approved. Follow the existing client setup.

## 11. API Surface

Use the existing route conventions if already established. The following is the expected capability set, not a mandate to duplicate routes that already exist.

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/agencies`
- `POST /api/agencies`
- `GET /api/agencies/:id`
- `PATCH /api/agencies/:id`
- `DELETE /api/agencies/:id`
- `PATCH /api/agencies/:id/stage`
- `GET /api/agencies/:id/history`
- `POST /api/agencies/:id/notes`
- `GET /api/agencies/:id/notes`
- `PATCH /api/agencies/:id/follow-up`
- `GET /api/follow-ups/overdue`
- `POST /api/agencies/import`

All protected routes require authentication and appropriate authorization. Use consistent status codes and error response shapes.

## 12. Seed Data

Provide a repeatable seed script that creates:
- Two associate accounts.
- One lead account.
- Approximately 15 fictional agency records distributed between associates.
- Varied pipeline stages.
- Some past and future follow-up dates.

Use fictional names and reserved/example contact details. Do not use real people's private contact information. Running the seed script more than once must not create duplicate seed users or agencies.

Document development-only seed credentials in the README. Never reuse them in production.

## 13. Minimum Automated Tests

At minimum, test:
- Successful and unsuccessful login.
- Protected route without authentication.
- Associate can access own agency.
- Associate cannot access another associate's agency (404).
- Lead can access agencies across the team.
- Owner cannot be overridden by an associate.
- Valid stage transition records correct `from`, `to`, actor, and timestamp.
- Same-stage update does not create history.
- Invalid stage is rejected.
- CSV valid, duplicate, repeated-in-file, and invalid rows.
- CSV import assigns ownership correctly.
- Overdue results include every stage and sort oldest first.

Use the test framework already configured in the server. Do not replace it without a reason.

## 14. Out of Scope

Unless explicitly approved, do not implement:
- LinkedIn automation.
- Website scraping or automated lead discovery.
- Automated email sending.
- External CRM integrations.
- Billing.
- Real-time collaboration.
- Complex analytics.

## 15. Acceptance Criteria

The project is ready for submission when:
- Authentication works.
- Associate and lead permissions are enforced server-side.
- Agency CRUD works.
- Duplicate websites are prevented reliably.
- CSV import reports added, duplicate, and invalid rows accurately.
- Stage transitions and history are correct.
- Notes and follow-up dates work.
- Overdue follow-ups include all stages and are sorted oldest first.
- Search and filters respect role permissions.
- Required tests pass.
- The interface is usable and responsive.
- README setup, seed, and test instructions match the actual repository.
