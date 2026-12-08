# SAM-XR — inspection and branding milestone

Date: 2026-09-13. Scope: inspect the supplied source, rename the brand, and check for regressions. Independent crawling, indexing, and ranking are not implemented in this milestone.

## Inspection result

The original archive contains 91 source/configuration/documentation files. It contains no installed dependencies, actual `.env` file, database dump, Git history, or live deployment identity file. Inspection covered the application code, routes, models, providers, frontend pages/components, configuration, migrations, tests, and documentation; generated dependency/schema files were inspected as structured data.

The application is currently a search interface and personal research workspace. It returns deterministic demonstration cards by default. An optional Brave adapter can obtain real external search results. Neither mode uses a SAM-XR crawler or index.

## Technology stack

| Layer | Found in this source | Main location |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 6; React Router 7 | `frontend/package.json`, `frontend/src/App.tsx` |
| Styling | Handwritten responsive CSS, Lucide icons, externally loaded Google Fonts; no Tailwind | `frontend/src/styles.css` |
| Backend | Python, FastAPI 0.115.12, Uvicorn 0.34.2 | `backend/requirements.txt`, `backend/app/main.py` |
| Database | MySQL for production; SQLite is the default development fallback | `backend/app/config/settings.py` |
| ORM/migrations | SQLAlchemy 2.0.40 and Alembic 1.15.2 | `backend/app/database/session.py`, `backend/alembic` |
| Authentication | Argon2 via pwdlib; HS256 JWTs via PyJWT; revocable sessions stored in the database | `backend/app/auth/security.py` |
| Validation | Pydantic, pydantic-settings, email-validator | `backend/app/schemas/contracts.py` |
| External HTTP | HTTPX; legacy Brave search and optional OpenAI answer adapters | `backend/app/providers` |
| Tests | pytest, Ruff, Vitest, Playwright | `backend/tests`, `frontend/src/**/*.test.ts`, `frontend/e2e` |
| Deployment files | Docker Compose, Nginx, Render backend template, Vercel frontend config, GitHub Actions | Root deployment files and `.github/workflows/ci.yml` |

No dependencies were added, removed, or upgraded. The supplied frontend lockfile resolves React 19.2.8, React Router 7.18.3, Vite 6.4.3, Vitest 3.2.7, TypeScript 5.7.3, and Playwright 1.51.1. Backend direct requirements are pinned, but transitive Python dependencies are not fully locked. Checks used Python 3.12.14 and Node 24.19.0 on Linux; the source recommends Node 22 and includes Windows instructions.

## Current architecture

```mermaid
flowchart TD
    U["User in React website"] --> A["FastAPI backend"]
    A --> P{"Configured search provider"}
    P --> M["Demo cards by default"]
    P --> B["Brave Search API if enabled"]
    A --> D["SQLAlchemy: MySQL or SQLite"]
    A --> C["Temporary search context"]
    C --> R["Answer template or optional OpenAI"]
```

The database stores accounts and saved research. It does not contain a collection of crawled documents or an inverted index. The temporary context holds the current query/results for follow-ups and comparison; it is not a search index.

### What happens after a search

1. `frontend/src/components/SearchBox.tsx` encodes the query, mode, and focus in a browser URL.
2. `frontend/src/pages/SearchResults.tsx` uses the shared API client to request `GET /search?q=...&mode=...&focus=...`. Vite's local `/api` proxy forwards this to FastAPI.
3. `backend/app/routes/search.py` validates the query and checks authentication if a token is supplied.
4. `backend/app/providers/search.py` chooses the configured provider. `mock` returns up to six illustrative cards, substitutes the query into titles, and filters predefined categories. It does not download or rank pages. `brave` sends the query to Brave and preserves its returned result ordering; it does not crawl the result URLs.
5. The backend stores a temporary context and, for signed-in users with search memory enabled, writes the query to `search_history`.
6. Results, demo status, source indicators, and template suggestions return to React. A separate `POST /ai/answer` request loads the answer panel. Its default implementation is a template/excerpt renderer, not a language model.

There is no tokenization pipeline, document corpus, inverted index, custom relevance score, BM25 calculation, or full-page snippet extraction yet.

## Actual features and placeholders

| Feature | Current status and evidence |
|---|---|
| Register/login/logout, profile, password change | Implemented; backend tests pass. Logout and password changes revoke database sessions. |
| History, opt-out/clear, saved searches, favorites | Implemented; ownership and privacy-control tests pass. History currently defaults to enabled. |
| Journeys and branching | Implemented with database records, same-journey parent validation, and CRUD tests. |
| Workspaces and notes | Implemented; the real TypeScript API client test verifies persistence through HTTP. |
| Dashboard counts | Read from database count endpoints, not hardcoded marketing numbers. |
| Demo search | Works as a labeled demonstration; its cards are fixtures, not discovered webpages. |
| Brave search adapter | Implemented; HTTP contract tests pass using mock responses. Actual Brave service calls were not tested. |
| Answer/Lens/follow-up panel | Default responses are deterministic templates. Optional OpenAI adapter exists and has mocked contract tests; no live AI call was tested. |
| Source comparison | Real deterministic shared/distinct-word comparison of snippets; not fact checking or contradiction detection. |
| Search Map and suggestions | Clickable query templates; not an extracted knowledge graph. |
| Deep Research | A research-oriented layout; no autonomous research or crawling. |
| Images, image upload, microphone | Explicit placeholders. No image retrieval, upload processing, or voice recognition. |
| Places and shopping | Search modes exist; no map, geolocation, hours, live inventory, or price-comparison implementation. |
| Curated homepage topics | Fixed starter questions; not measured live trends. |
| Responsive interface and theme | Implemented in source; frontend compiles. Visual/browser regression checks could not run here. |
| Independent crawler/index/ranking | Absent. These are the next engine-development milestones. |

No application failure was observed in the executed backend, unit, build, migration, and client/API integration checks. Unimplemented features above must not be described as working capabilities. Existing browser behavior, MySQL integration, and deployments are not certified by these checks.

## Pages and components

| Browser route | Component / purpose |
|---|---|
| `/` | `Home.tsx`: search form, curated prompts, recent account history |
| `/search` | `SearchResults.tsx`: cards, answer panel, source comparison, prompt map |
| `/login`, `/register` | `Auth.tsx` |
| `/dashboard`, `/journeys`, `/saved` | `Dashboard.tsx` with different sections; protected |
| `/journeys/:id`, `/workspaces/:id` | `ContainerPage.tsx`; protected |
| `/profile` | `Settings.tsx` in profile mode; protected |
| `/settings` | Theme and privacy information; account controls when signed in |
| Unmatched routes | `NotFound.tsx` |

Shared components are `SearchBox`, `AIAnswer`, `SearchMap`, `SaveDialog`, and feedback/dialog components in `UI.tsx`. `Shell.tsx` owns desktop/mobile navigation and the shared footer, so its branding update applies across pages. `AppContext.tsx` owns user/theme state; `services/api.ts` owns HTTP requests and the tab's token. Loading and 404 text contain no old brand; their shared shell now displays SAM-XR. `Dashboard.tsx` also contains no standalone old-brand text and needs no direct edit.

## Database and endpoints

The nine application tables are `users`, `auth_sessions`, `search_history`, `saved_searches`, `favorites`, `search_journeys`, `journey_items`, `workspaces`, and `workspace_items`. Alembic separately tracks the schema revision. User-owned records reference `users`; journey/workspace children reference their parent containers. No tables or migrations changed.

The API has 34 documented operations across 24 paths. The complete method/path/access table is in [API.md](API.md). It covers authentication/profile/password changes, `/search`, `/ai/answer`, `/search/compare`, history and usage, saved searches/favorites, journey/workspace CRUD and child items, plus `/health` and `/ready`. Interactive `/docs`, `/redoc`, and `/openapi.json` are FastAPI documentation routes. Endpoint paths and request/response shapes are preserved.

## Environment variables

| Variables | Purpose / current default |
|---|---|
| `ENVIRONMENT` | `development`, `test`, or `production` |
| `DATABASE_URL`, `DATABASE_SSL_CA` | Database connection and optional MySQL TLS CA; default SQLite filename remains `nail-dev.db` |
| `JWT_SECRET`, `JWT_EXPIRE_MINUTES` | Signing secret and token lifetime; 60 minutes by default. Empty development secret generates a random value each process start. |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Supported settings; defaults remain `nail-api` and `nail-web` to preserve token compatibility |
| `CORS_ORIGINS` | Explicit allowed frontend origins; production validator rejects wildcard/HTTP settings |
| `SEARCH_PROVIDER`, `BRAVE_API_KEY` | Default `mock`; `brave` is the inherited external-search path |
| `AI_PROVIDER`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Default `mock`; optional external answer provider |
| `RATE_LIMIT_PER_MINUTE`, `AUTH_RATE_LIMIT_PER_MINUTE` | Per-process request limits; defaults 90 and 10 |
| `VITE_API_BASE_URL` | Public frontend setting; default `/api` |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, root `JWT_SECRET` | Local Compose settings; example values are empty |
| `TEST_DATABASE_URL`, `NAIL_E2E_START_API`, `VITE_INTEGRATION`, `CI` | Existing test/runner switches; not renamed |

The root, backend, and frontend `.env.example` files already exist and contain blank secret fields or explicit connection placeholders. No real credential was inserted. Never put secrets in `VITE_*` variables.

## Main problems and security/privacy findings

1. **The engine itself is missing.** All independent-search components are future work. The legacy Brave path conflicts with the desired final architecture and must be replaced when the local index is ready. Both providers remain set to `mock` by default, and this milestone made no commercial search requests.
2. **Search history is enabled by default.** `User.remember_history` defaults to `True`, and signed-in queries are stored without an automatic retention limit. Change this behavior deliberately during stabilization, with opt-in controls and a plan for existing data.
3. **There are privacy-relevant external requests.** CSS loads Google Fonts. Enabling Brave sends it the query; enabling OpenAI sends query/result snippets/follow-up context. No advertising/analytics tracker was found in the supplied source, but the app is not anonymous.
4. **IPs and queries need a retention policy.** The limiter keeps raw client IP keys in bounded RAM buckets; idle IP keys are removed by eviction/restart rather than a timed purge. Context access expires after 30 minutes, but expired entries are physically pruned on later searches, not by a background deletion timer. Query URLs can remain in browser history and server/proxy logs; Nginx does not explicitly disable access logging. These are not guarantees of prompt data deletion.
5. **Tokens remain accessible to JavaScript.** `sessionStorage` preserves a login in the current tab; any future XSS could read that token. Current React rendering uses escaped text, and external link helpers reject non-HTTP(S) URLs. No raw-HTML injection/eval sink was found in the source scan. This is a basic review, not a proof that no XSS can exist.
6. **Deployment controls still need verification.** Vercel CSP allows connections to `https://*.onrender.com`; use an exact backend origin when deploying. Production configuration validates JWT-secret length, MySQL, and explicit HTTPS CORS, but these checks do not prove a deployment is securely configured. No deployment was made.
7. **Some boundaries are deliberately simple.** Contexts and rate limiting are single-process. A restart loses contexts, and an unset development JWT secret invalidates previous tokens. Keep one backend worker for this project. There is no email verification, password-recovery email, MFA, or account-deletion endpoint.
8. **The review has limits.** No real API keys, private keys, or actual `.env` file were found in the archive. Password-like constants in tests/CI are synthetic fixtures, and the dummy password hash supports login timing checks; none is a default application account. There is no Git history in the ZIP, so earlier secret commits cannot be assessed. Dependency vulnerability auditing, live MySQL, Docker, and deployed security checks were not performed.

Existing controls worth preserving are Argon2 hashing, fixed-algorithm JWT verification with issuer/audience/expiry/JTI checks, session revocation, per-owner SQLAlchemy queries, parameterized SQL, safe link protocols, validation limits/redacted validation errors, non-wildcard CORS, and safe database/provider error messages. Backend tests exercise these behaviors.

## Rename decisions

Visible branding, accessibility labels, metadata, the API title, package names, optional AI persona text, synthetic demo URLs, the CI display title, README text, and architecture documentation now use SAM-XR. The favicon keeps the original design/colors and changes its letter from N to S with an accessible SAM-XR title. Its URL and Vercel route exception were updated together. The VS Code workspace and browser test filenames were renamed, with test selectors updated to the new visible labels.

The application logic, dependency versions, endpoint paths, database schema, and CSS layout were preserved. Historical migrations remain byte-for-byte unchanged.

| Remaining legacy reference | Why it remains |
|---|---|
| `nail-dev.db`, `test-nail.db`, MySQL `nail` / `nail_test`, SQL connection examples | Preserve database destinations and test configuration |
| `nail-api`, `nail-web` in JWT settings | Changing them would reject previously issued tokens |
| `nail.session`, `nail.theme`, `nail:session-expired` | Preserve saved browser preferences, active session storage, and event wiring |
| `.ask-nail` in JSX/CSS | Internal styling hook, not displayed branding |
| `NAIL_E2E_START_API` | Existing CI/Playwright switch |
| Migration filename/docstring and revision `bff2cab03220` | Frozen migration history |
| `nail` Docker OS user, `nail-api` Render service name, logger namespace | Internal/runtime/deployment identities |
| Test fixture password/domain and integration temporary-directory prefix | Synthetic test identifiers, not user-facing branding or real credentials |
| This report's old filenames/compatibility notes | Audit trail explaining the rename |

After renaming, the source scan found no unclassified visible NAIL branding. It still finds the deliberate compatibility/historical references above. A zero-result repository search would require changing technical/history strings that do not need renaming.

For an existing local installation, keep your private `.env` and database files outside this source archive and carry them into your chosen working folder carefully. Renaming a folder changes Docker Compose's default project name, which can select a different named volume: if the old Compose project was `nail`, use `docker compose -p nail up --build` to reuse its identity. If it used another project name, retain that exact name. No database files or volumes were moved or deleted here.

## Verification performed in this milestone

| Check | Original source | Renamed source |
|---|---|---|
| Backend API/provider/security tests on SQLite | 45 passed | 45 passed |
| Ruff checks on backend app/tests | Passed | Passed |
| Frontend unit tests | 4 passed | 4 passed |
| Actual TypeScript API client against a running FastAPI server | Passed | Passed: registration, demo search/answer, saving, workspace persistence, deletion, logout revocation |
| TypeScript compilation and Vite production build | Passed | Passed |
| Initial migration on an empty SQLite database | Not repeated for baseline | Passed |
| Alembic model/schema consistency | Not repeated for baseline | Passed; no pending operations |
| Combined frontend/backend runner and Vite API proxy | Not repeated for baseline | Passed on localhost; readiness, search, API title and favicon verified |
| HTML shells for 10 frontend routes | Not repeated for baseline | Passed; correct title and favicon reference, not a React rendering test |
| Browser visual/Playwright viewport suite | Not run | Blocked: Chromium fails at startup because the environment denies its socket operation |
| Live MySQL, Docker/Compose, GitHub CI, Render/Vercel deployment | Not run | Not run |
| Live Brave/OpenAI service calls | Not run | Not run; provider contracts used mocked HTTP responses |

The frontend integration test is intentionally skipped by plain `npm test`; `python scripts/verify_integration.py` enables it and passed all five frontend tests, including the four unit tests. The backend emitted one third-party Starlette/AnyIO deprecation warning on both runs. npm reported an environment proxy-configuration warning; neither warning caused a test/build failure.

The default Vite listener also hit this environment's network-interface enumeration restriction. The combined development runner is checked using the narrower `--host 127.0.0.1 --strictPort` flags; no project source changes are needed for those flags. HTTP route-shell checks are distinct from browser/React rendering checks and cannot establish visual/mobile correctness.

## Next milestone

Stabilize privacy defaults and simplify the interface's unsupported modes, then explain/design the independent search pipeline using the existing FastAPI/SQLAlchemy stack. The first crawler should use a small allowlisted set of permitted public pages and a local protected command. Document storage, inverted-index tables, ranking, and frontend integration will be introduced in subsequent small stages. Do not claim crawler/BM25 achievements on a resume until those features are implemented and tested.

## Exact changed-file list

Paths below are relative to the renamed `SAM-XR/` folder. The root folder was renamed from `NAIL/`. Dependency installations, temporary databases, caches, build output, and test artifacts are excluded from the delivered source ZIP.

| Action | File |
|---|---|
| Modified | `.github/workflows/ci.yml` |
| Modified | `README.md` |
| Modified | `START-HERE.md` |
| Modified | `backend/app/main.py` |
| Modified | `backend/app/providers/ai.py` |
| Modified | `backend/app/providers/search.py` |
| Modified | `docs/ARCHITECTURE.md` |
| Modified | `docs/VERIFICATION.md` |
| Modified | `docs/openapi.json` |
| Renamed and edited | `frontend/e2e/nail.spec.ts` → `frontend/e2e/sam-xr.spec.ts` |
| Modified | `frontend/index.html` |
| Modified | `frontend/package-lock.json` |
| Modified | `frontend/package.json` |
| Renamed and edited | `frontend/public/nail.svg` → `frontend/public/sam-xr.svg` |
| Modified | `frontend/src/components/AIAnswer.tsx` |
| Modified | `frontend/src/layouts/Shell.tsx` |
| Modified | `frontend/src/pages/Auth.tsx` |
| Modified | `frontend/src/pages/ContainerPage.tsx` |
| Modified | `frontend/src/pages/Home.tsx` |
| Modified | `frontend/src/pages/Settings.tsx` |
| Modified | `frontend/src/services/api.ts` |
| Modified | `frontend/vercel.json` |
| Renamed | `nail.code-workspace` → `sam-xr.code-workspace` |
| Modified | `package.json` |
| Added | `docs/MILESTONE-1.md` |

**Total: 24 existing files affected, 1 documentation file added.** No existing source files were deleted other than replacing the three renamed paths.
