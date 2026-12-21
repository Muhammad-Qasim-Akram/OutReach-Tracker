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

Run from the `server/` directory with `MONGODB_URI` configured in `server/.env`:

```bash
npm run seed
```

The user seed creates missing users and leaves existing users unchanged. It hashes passwords with `bcryptjs` and is safe to rerun. Then seed fictional agency records with a separate command:

```bash
npm run seed:agencies
```

The agency seed requires the two associate accounts created by `npm run seed`. It adds 15 fictional agencies (8 assigned to Associate One and 7 to Associate Two), with varied stages and follow-up dates. Existing normalized websites are skipped, so the command is safe to rerun and does not replace or delete existing records.

Development-only credentials:

| Role | Email | Password |
|---|---|---|
| Associate | `associate.one@example.test` | `AssociateDemo#2026` |
| Associate | `associate.two@example.test` | `AssociateDemo2#2026` |
| Lead | `lead@example.test` | `LeadDemo#2026` |

These accounts and passwords are for local development only. Do not use them in production.

## Website Duplicate Policy

Agency websites are parsed as HTTP or HTTPS URLs. The normalized duplicate key ignores the scheme, a leading `www.`, trailing slashes, and fragments; it lowercases the host while preserving the path and query. For example, `http://www.example.com/` and `https://example.com` share a key, while different paths or queries remain distinct.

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
