# Verification record

For the current SAM-XR inspection/rename checks, see [MILESTONE-1.md](MILESTONE-1.md). The record below was supplied in the original ZIP; it is historical and is not evidence that these checks ran during this rename session.

Build-session date: 2026-09-09.

| Check | Actual result |
|---|---|
| Backend API/provider/security suite | **45 passed** on SQLite; one third-party Starlette/AnyIO deprecation warning |
| Frontend URL/query/date unit tests | **4 passed** |
| Real TypeScript API client → running FastAPI HTTP server | **1 passed**, covering registration, search, AI response, saved search, workspace note persistence, deletion and logout revocation |
| TypeScript compilation + Vite production build | **Passed** |
| Python Ruff checks | **Passed** |
| Alembic upgrade on a new SQLite database | **Passed** |
| Alembic model/schema consistency check | **Passed**, no pending operations |
| MySQL dialect migration compilation | **Passed**, SQL included in `schema.mysql.sql` |
| Desktop browser homepage | Rendered and visually inspected; navigation to search exercised |
| Full browser/frontend→backend flow in hosted preview | **Blocked by preview environment**: Python interpreter was not available inside the restricted preview runtime, so the proxy could not reach a backend |
| 375 / 390 / 768 / 1440 px browser suites | Implemented in Playwright, **not executed in this session** |
| Live MySQL database integration | **Not run here**; MySQL CI service configured |
| Live Brave/OpenAI calls | **Not run**; no credentials supplied; adapter contracts tested with mock HTTP responses |
| Docker image build / Compose stack | Configuration prepared, **not run**; Docker unavailable here |
| GitHub Actions | Workflow prepared, **not run in a remote repository** |
| Render / Vercel / managed MySQL deployment | **Not provisioned or deployed** |

## What the tests verify

Authentication tests cover case-normalized duplicate registration, Argon2 hashing, safe profile responses, incorrect passwords, protected endpoints, expired/tampered tokens, logout revocation, password-change revocation, password whitespace preservation and validation-error redaction.

Personal-data tests cover saved-search CRUD and ownership boundaries, safe favorite URLs, history opt-out/clearing, context ownership and expiry, cross-journey parent rejection, branching, parent deletion semantics, workspace item types, and container ownership isolation.

Search tests cover all nine mode values and eight focused categories, invalid inputs, clearly labeled demo sources, absence of invented publication dates, zero real-source confidence counts for demo cards, lens responses, follow-ups, map/suggestion output, comparison limits and unknown-source rejection.

Provider contract tests verify normalized Brave response handling, safe URL filtering, safe provider errors, OpenAI response parsing, source ID matching, and refusal to turn demo fixtures into factual live-AI answers. These do not substitute for testing actual provider credentials and contracts.

The real client/server test uses the same `frontend/src/services/api.ts` module used by React. A temporary FastAPI process and temporary database are created by `scripts/verify_integration.py`, then disposed. No user accounts or external services are involved.

## Remaining release gate

Run MySQL CI and the browser suite, confirm deployed HTTPS/CORS/CSP behavior, validate database TLS/backups, inspect live provider behavior with your actual plan, and complete a deployment-specific security/load review before public release. This repository is a functional, tested development implementation with production-style architecture; it is not a claim of a fully audited or provisioned production service.
