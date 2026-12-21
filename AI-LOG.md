## 2026-12-21 — Phase 1 backend foundation

- User asked to implement Phase 1 backend foundation, limit changes to server plus `TASKS.md`/`REPORT.md`, verify relevant behavior, and stop after the phase.
- Assistant added the Express app, Mongoose connection helper, dotenv-backed server entry, health route, centralized 404/error middleware, server scripts, `.env.example`, and three Jest/Supertest checks. Assistant updated Phase 1 checklist/report. No packages were added or installed.
- Assistant's first sandboxed test attempt failed because local loopback access was denied. With loopback access, tests passed (1 suite, 3 tests). Assistant changed the malformed-JSON assertion after the first permitted test run showed Express returned its parser message rather than the generic 500 message originally expected by the assertion.
- Assistant ran `npm start` without a configured URI; it exited with `MONGODB_URI is required`. It found no local MongoDB listener. The existing in-memory MongoDB helper lacked its binary and attempted an 881 MB download; assistant stopped it. At that point live database connectivity and a connected health response were not verified.
- User reports installing MongoDB locally, setting the connection string in `.env`, and running the test personally. The test result and any output were not provided in chat, so they are not independently verified here.
- User's independent setup and test run were not assistant-written or assistant-verified. No code review, challenge, or correction of the assistant's implementation was reported in this exchange.

