# API reference

Local API origin: `http://localhost:8000`. Interactive OpenAPI documentation: `/docs`; machine-readable schema: `/openapi.json` (also included here as `openapi.json`). Vite proxies `/api/*` to the backend locally. Deployed Render paths have no `/api` prefix.

Protected requests use `Authorization: Bearer YOUR_ACCESS_TOKEN`. Register and login accept JSON (not form data). Login responses include `access_token`, `token_type` and a password-free `user` object.

| Method | Path | Access / action |
|---|---|---|
| POST | `/auth/register` | Public; name, email, password of 10–128 characters; 201 |
| POST | `/auth/login` | Public; email/password; 200 |
| POST | `/auth/logout` | Protected; revoke current session; 204 |
| GET | `/auth/profile` | Protected profile |
| PATCH | `/auth/profile` | Protected; name and remember_history |
| POST | `/auth/change-password` | Protected; current_password and new_password; revoke all sessions; 204 |
| GET | `/search?q=...&mode=ai&focus=web` | Public/optional auth; source records, context, map, suggestions, evidence indicators |
| POST | `/ai/answer` | Context possession and matching ownership; context_id, lens, optional question |
| POST | `/search/compare` | Context possession and matching ownership; context_id, 2–5 distinct result_ids |
| GET | `/history` | Protected; latest items, optional limit/offset |
| DELETE | `/history` | Protected; clear history and user's temporary contexts; 204 |
| GET | `/usage` | Protected; database-backed counts |
| GET / POST | `/saved-searches` | Protected; create with query, mode, focus; 201 on create |
| DELETE | `/saved-searches/{id}` | Protected owner; 204 |
| GET / POST | `/favorites` | Protected; create title, http(s) URL, description; 201 |
| DELETE | `/favorites/{id}` | Protected owner; 204 |
| GET / POST | `/journeys` | Protected; create with name; 201 |
| GET / PATCH / DELETE | `/journeys/{id}` | Protected owner; read with items, rename, delete |
| POST | `/journeys/{id}/items` | Protected owner; query/mode/focus and optional same-journey parent_id |
| DELETE | `/journeys/{id}/items/{item_id}` | Protected owner; remove node, preserve child nodes |
| GET / POST | `/workspaces` | Protected; create with name; 201 |
| GET / PATCH / DELETE | `/workspaces/{id}` | Protected owner; read with items, rename, delete |
| POST | `/workspaces/{id}/items` | Protected owner; kind, title, bounded content JSON |
| DELETE | `/workspaces/{id}/items/{item_id}` | Protected owner; 204 |
| GET | `/health` | Liveness and active provider labels |
| GET | `/ready` | Database and schema readiness |

Query length: 1–500 after trimming. Follow-up length: 1–1000. Container names: 1–120. Workspace content: at most 30,000 serialized characters. Unexpected body fields are rejected. Validation responses exclude submitted field values so passwords are not echoed.

Modes: `quick`, `ai`, `research`, `academic`, `code`, `news`, `images`, `shopping`, `local`.

Focus: `web`, `academic`, `documentation`, `news`, `forums`, `government`, `papers`, `videos`, `shopping`.

Lens: `Quick Answer`, `Beginner Explanation`, `Expert Explanation`, `Technical Explanation`, `Pros and Cons`, `Historical Context`, `Future Outlook`.

Workspace kinds: `link`, `ai_note`, `query`, `note`, `comparison`. URLs supplied inside content are restricted to HTTP/HTTPS; source URLs remain untrusted external links.

Collections accept `limit` (1–200, default 100) and `offset` (0+). Container detail returns its full item collection in this version.

Errors: 401 invalid/missing authentication; 404 not found or not owned/context expired; 409 duplicate registration; 422 validation; 429 rate limit with Retry-After; 502 external provider failure; 503 database failure. Internal exceptions and secrets are not returned.
