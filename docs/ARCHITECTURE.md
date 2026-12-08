# SAM-XR architecture

This describes the inherited application after its branding rename. Independent crawling, document indexing, and ranking are not implemented yet. See `MILESTONE-1.md` for the inspection findings and current development boundary.

SAM-XR is a monorepo with a Vite-built React SPA and a separately deployed Python API. MySQL is the production system of record; SQLite is an explicit, developer-only fallback for keyless/no-server startup and fast tests.

## Request flow

1. `SearchBox` creates an encoded URL containing query, mode and focus. Browser navigation, bookmarks and saved queries can replay the same search.
2. `SearchResults` calls the typed API client. It cancels stale requests when query, mode or user changes.
3. FastAPI validates the request, optionally authenticates a JWT, and resolves the selected search provider.
4. An asynchronous provider call returns normalized source records. Mock sources are labeled and excluded from evidence counts.
5. The service creates an unguessable temporary context key. Authenticated contexts require matching ownership; anonymous contexts require possession of the key. Keys expire after 30 minutes and are capped at 500 concurrent contexts.
6. The frontend loads the AI panel separately, preserving sources if the AI call fails. Lens changes reuse the source context; follow-ups include up to six recent exchanges.
7. Saving an item requires an authenticated user. Every personal read/update/delete filters by ownership.

## Data model

`users` has one-to-many relationships with `auth_sessions`, `search_history`, `saved_searches`, `favorites`, `search_journeys`, and `workspaces`.

`search_journeys` owns `journey_items`. A journey item may reference a parent item from the same journey. Deleting a parent sets child parent IDs to null, preserving child queries. Deleting a journey removes its items.

`workspaces` owns `workspace_items`. Items have a bounded JSON payload and a validated kind: link, AI note, query, user note, or source comparison. Saved AI notes include the supporting source records, so a note survives expiration of its temporary context.

User-owned entities cascade with the user relationship. Password hashes are never returned in API responses. Initial schema changes are frozen in a versioned Alembic migration.

## Provider boundaries

Search providers implement asynchronous `search(query, mode, focus)` and return normalized `SearchResult` objects. The shipped adapters are mock and Brave web/news. The factory selects only supported, explicitly configured providers.

AI providers implement asynchronous `answer(query, results, lens, question, messages)`. The shipped adapters are a transparent mock/excerpt renderer and OpenAI Responses. Demo inputs bypass the live AI adapter. Returned live answers are labeled model-generated, with supplied source IDs matched before rendering source pills.

All snippets are untrusted data. They are rendered as escaped text, never inserted as raw HTML. The AI system instructions explicitly reject instructions embedded in source content. This reduces prompt-injection risk but is not proof that a model will always follow the instructions. No tools or browsing capabilities are granted to the AI model.

## Security and failure behavior

- Argon2 password hashing; case-normalized email addresses; bounded request fields.
- JWT HS256 with required issuer, audience, issue time, expiry, subject and JTI.
- Persisted session JTIs allow immediate logout revocation. Password changes revoke all sessions.
- Explicit CORS origins and safe frontend URL protocols.
- Per-process IP rate limits for authentication and general APIs. Headers are not blindly trusted as client identity; proxy/IP handling must be configured for the actual trusted ingress.
- Secret-free frontend builds. Production rejects short JWT secrets, SQLite, wildcard CORS and HTTP origins.
- Safe SQLAlchemy/provider error messages; database rollbacks on failed sessions.
- Outbound provider calls have timeouts and fixed destinations. Source URLs are not fetched server-side, avoiding an unrestricted crawler/SSRF surface.
- Public deployment requires TLS, a secret manager, backups, dependency maintenance and an actual operational review. This is production-style source, not a claim of audited production security.

## Concurrency and scale

Provider I/O is asynchronous. Auth and personal-data routes use synchronous SQLAlchemy sessions through FastAPI worker threads. Search currently performs small synchronous history writes after provider I/O; move these to a dedicated database thread/task or adopt async SQLAlchemy if profiling shows event-loop blocking at higher traffic.

The context store and limiter are bounded but process-local. Ship one API worker initially. Before multi-worker or multi-instance deployment, replace both with shared Redis-backed services, implement per-account quotas and provider cost controls, and measure latency and database pool usage.

## Interface

Graphite surfaces and lime accents unify the homepage, search workspace, dashboards and account pages. Mobile navigation replaces the desktop sidebar at 600 px. The research sidebar stacks above results at 800 px; AI content uses a native collapsible details element. Source comparison scrolls within its dialog. Browser-native dialogs provide focus containment and Escape handling.

The map is an interactive prompt tree. Source Confidence is a set of evidence indicators, not a probability of truth. Date fields are shown only when supplied. Unknown contradictions remain unknown.
