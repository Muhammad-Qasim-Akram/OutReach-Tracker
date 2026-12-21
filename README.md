# OutReach-Tracker

A full-stack agency outreach tracker built with an existing React/Vite client and Node.js/Express server scaffold.

## Features

- Associate and Lead roles.
- Agency records and ownership.
- CSV import with duplicate detection.
- Outreach pipeline and stage history.
- Notes and follow-up dates.
- Overdue follow-up view.
- Search and filtering.

## Repository Structure

```text
OutReach-Tracker/
├── node_modules/            # Root-level dependencies (if used by root package)
├── client/       # React + Vite
├── server/       # Node.js + Express
├── AGENTS.md     # Instructions for Codex and other coding agents
├── SPEC.md       # Product requirements
├── TASKS.md      # Implementation checklist
├── REPORT.md     # Development and test record
├── README.md
└── .gitignore
```

The implementation must preserve the existing scaffold. Check `client/package.json`, `server/package.json`, and the root `package.json` for the actual scripts and dependencies.

## Setup

1. Install a supported Node.js LTS release.
2. Install dependencies using the existing package manifests.
3. Configure the server environment using the actual variable names read by the application.
4. Start the server and client using the scripts defined in their respective `package.json` files.

Example commands (adjust to the scripts already present):

```bash
cd server
npm install
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Do not copy example environment values into production. Keep secrets in ignored `.env` files and provide only safe placeholders in `.env.example`.

## Environment Variables

Document the exact variables required by the implementation here after inspecting the server configuration. Never commit real secrets.

## Database Seed

Document the actual seed command and development-only test credentials after the seed script is implemented. Seed accounts must not be used in production.

## Tests

Document the actual test command from `server/package.json` after confirming it. Tests should cover authentication, role/ownership enforcement, stage history, CSV import, and follow-up ordering.

## CSV Format

Expected columns:

```csv
name,website,country,contactName,contactEmail
Example Agency,https://example.com,Pakistan,Alex Smith,alex@example.com
```

## Development Documentation

- `AGENTS.md` — instructions for Codex.
- `SPEC.md` — product requirements and acceptance criteria.
- `TASKS.md` — implementation sequence and checklist.
- `REPORT.md` — factual development log and verification record.

## Scope

Agency records are entered manually or through CSV. Website scraping and LinkedIn automation are out of scope.
