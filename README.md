# SAM-XR

**Goal: a small independent private search engine for a college/resume project.**

**Current milestone: inspection and branding rename only.** This version does not yet crawl or index webpages and has no custom ranking algorithm. Those features will be built incrementally. Keep `SEARCH_PROVIDER=mock` and `AI_PROVIDER=mock` while developing the independent engine; no external search or AI credentials are needed. The inherited Brave/OpenAI adapters are legacy functionality, not the planned SAM-XR search architecture.

See [the inspection and rename report](docs/MILESTONE-1.md) for the current architecture, feature inventory, security/privacy findings, exact file changes, and verification results. Some internal `nail` identifiers remain deliberately for database, session, deployment, and migration compatibility.

**A search engine interface and personal research workspace built with React, Vite, FastAPI, SQLAlchemy, and MySQL.**

SAM-XR is a search aggregation and intelligence layer. It does **not** own a global web index. Default search cards are deterministic, explicitly labeled demo fixtures. The default AI provider is a transparent template/excerpt renderer, not a language model. No paid keys are needed to run the application.

## Start here — Windows / VS Code

Install **Python 3.12**, **Node.js 22 LTS**, and optionally **MySQL 8.4** or Docker. Extract this project, then open the `SAM-XR` folder in VS Code. You can also open `sam-xr.code-workspace`.

Open a terminal at the project root:

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Paste the generated value into `JWT_SECRET` in `backend/.env`. Do not commit this file. Leave `DATABASE_URL=sqlite:///./nail-dev.db` for the no-server development preview, **or configure MySQL below**. Production mode requires MySQL and a persistent secret.

Apply the initial migration to a new database, then start the API:

```powershell
alembic upgrade head
uvicorn app.main:app --reload
```

In a second terminal at the project root:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open **http://localhost:4173**. API documentation is at **http://localhost:8000/docs**; health and database readiness are at `/health` and `/ready`.

If PowerShell blocks activation, use `venv\Scripts\python.exe -m pip install -r requirements.txt` and `venv\Scripts\python.exe -m uvicorn app.main:app --reload`, or activate through Command Prompt. You do not need to change your system execution policy.

macOS/Linux activation: `source venv/bin/activate`. Copy the env files with `cp`.

After dependencies are installed, `npm run dev` **from the project root** starts both services through `scripts/dev.mjs`. Do not run that combined command alongside separately started services. It uses the Python environment at `backend/venv`.

## MySQL setup

Use MySQL 8.4. From an administrative MySQL session, replace the sample password with a unique local value:

```sql
CREATE DATABASE nail CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'nail'@'localhost' IDENTIFIED BY 'REPLACE_WITH_YOUR_PASSWORD';
GRANT ALL PRIVILEGES ON nail.* TO 'nail'@'localhost';
```

Set in `backend/.env`:

```dotenv
DATABASE_URL=mysql+pymysql://nail:YOUR_URL_ENCODED_PASSWORD@localhost:3306/nail?charset=utf8mb4
```

URL-encode special characters in the password. From `backend`, run `alembic upgrade head` before starting the API. The same SQLAlchemy models power both MySQL and the optional SQLite development fallback.

Alternatively, copy root `.env.example` to `.env`, fill all three values with independently generated URL-safe random strings, then:

```bash
docker compose up --build
```

Open **http://localhost:8080**. This starts MySQL, the API, and the frontend behind Nginx. `docker compose down` preserves the database volume; `down -v` destroys it. This Compose setup is for local use; production requires HTTPS, managed secrets, and database backups.

If you already started the development server without migrations, it auto-created development tables. To test migrations, use a **new empty database**. Do not run an initial create-table migration over an unversioned existing schema without reviewing/baselining it first. Production never auto-creates tables.

## What works

| Area | Implementation |
|---|---|
| Accounts | Registration, login, logout, profile, password change, Argon2 hashing, expiring JWTs, server-side session revocation |
| Search | Quick, AI, Deep Research, Academic, Code, News, Images, Shopping and Places selectors; validated query and source focus |
| Providers | MockSearchProvider plus Brave web/news adapter; MockAIProvider plus OpenAI Responses adapter; configuration selects provider |
| SAM-XR Lens | Seven perspectives without rerunning the source search; research/code modes choose a relevant initial lens |
| Ask SAM-XR | Follow-up questions use a bounded, temporary, ownership-checked search context |
| Source Compare | Select 2–5 cards; view excerpts, source type, dates, shared/distinct terms and evidence limitations; save the comparison |
| Search Map | Accessible clickable exploration branches. These are query templates, not a mined knowledge graph |
| Search memory | History, privacy opt-out, clear history, saved searches, favorites |
| Journeys | Create/rename/delete journeys; save search nodes, attach child branches, revisit and delete nodes |
| Workspaces | Create/rename/delete; save links, queries, AI notes with supporting sources, user notes and comparisons; remove items |
| Dashboard | Real database counts, recent activity, saved searches, favorites, journeys, workspaces and settings |
| Design | Responsive dark/light interface, mobile navigation, keyboard shortcuts, native accessible dialogs, loading/error/empty states |
| Operations | Alembic migrations, OpenAPI docs, rate limiting, CI, Docker, Vercel/Render configuration |

## Deliberate limitations

- Demo results use `example.com` fixtures. They do not claim to contain real retrieved findings, publication dates, live popularity or relevance scores. Homepage discovery topics are curated examples, not live trends.
- Images, image-upload search, and microphone controls are labeled placeholders. No image or microphone data is collected.
- Shopping and Places currently use web discovery. There is no live product inventory, price comparison, map/geolocation, or place-hours integration.
- Deep Research is a detailed research **layout**, not an autonomous crawler or multi-step research agent. Answers use result **snippets**, not retrieved full pages.
- Mock Lens perspectives are deterministic research guidance. Meaningful factual AI synthesis requires **both** live search and a configured language-model provider.
- Source Compare is an excerpt/term comparison. It does not infer semantic consensus, extract verified facts, or detect contradictions. Source Confidence explicitly reports “not assessed” where evidence does not support a conclusion.
- Focus categories are scoped query hints; live providers may still return out-of-scope results. Documentation/academic lists are configurable starter scopes, not exhaustive coverage.
- Search contexts and the IP limiter are single-process, bounded in-memory services. Run **one worker**. Use Redis and a shared gateway limiter before horizontal scaling.
- Browser session tokens live in `sessionStorage` for tab persistence. They are not stored in localStorage. Harden further with a same-origin BFF/HttpOnly cookies and CSRF controls before operating a large public authentication service. There is no email verification, password-reset email, or MFA flow in this version.
- Personal lists show the latest 100 items in the UI; collection APIs support `limit`/`offset` pagination up to 200 items per page.

## Legacy live providers — outside the independent-engine goal

This section documents the adapters inherited from the original application. Enabling Brave makes search dependent on an external search API. The next development stages will replace that path with SAM-XR's own crawler, stored documents, index, and ranking; these instructions do not implement independent search.

Only put credentials in the backend environment:

```dotenv
SEARCH_PROVIDER=brave
BRAVE_API_KEY=your_real_key
AI_PROVIDER=openai
OPENAI_API_KEY=your_real_key
OPENAI_MODEL=gpt-4.1-mini
```

Restart the API. Setting a key alone does not activate a provider: the corresponding provider selector must also change. Selecting a provider without its key fails startup rather than silently returning mock data. Provider failures return safe 502 errors. Demo sources are never sent to the live AI adapter as if they were factual evidence.

The frontend displays the provider/demo status returned by the API. `VITE_*` values are public build-time settings: **never place API keys in them**. For additional providers, implement `SearchProvider.search` or `AIProvider.answer`, extend the settings selector, and update the provider factory. Gemini, Anthropic, local-model and custom-index integrations are extension points, not implemented adapters.

Provider documentation: [Brave web search](https://api-dashboard.search.brave.com/app/documentation/web-search/get-started), [OpenAI Responses](https://platform.openai.com/docs/api-reference/responses). Confirm your provider plan permits your intended display, retention and synthesis use.

## Project structure

- `frontend/src/pages` — route screens for search, accounts, dashboard, journeys/workspaces and settings.
- `frontend/src/components` — reusable search, AI answer, map, save-dialog and feedback components.
- `frontend/src/context`, `services`, `utils`, `layouts` — auth/theme state, typed API client, helpers and navigation.
- `backend/app/config`, `database`, `models`, `schemas` — configuration, session lifecycle, SQLAlchemy entities and validation.
- `backend/app/auth`, `routes`, `services`, `providers`, `utils` — security, HTTP layer, context/intelligence logic, provider adapters and rate limiting.
- `backend/alembic` — versioned schema migrations.
- `backend/tests`, `frontend/src/**/*.test.ts`, `frontend/e2e` — API, client/unit, and browser test suites.
- `docs` — architecture, endpoint reference, deployment instructions and verification record.
- `scripts` — combined development runner and real client/API integration check.

## Tests and verification

```bash
# From backend, with venv active:
pytest -q
ruff check app tests
alembic check

# From frontend:
npm test
npm run build

# From project root, after both dependency installations:
python scripts/verify_integration.py
```

The integration runner starts a temporary FastAPI server and uses the **actual TypeScript frontend API client** over HTTP. It creates only synthetic test data in a temporary SQLite database, verifies register/search/AI/save/workspace/logout, then shuts the server down.

A Playwright suite is included for 375, 390, 768, and 1440 px widths. To run it locally, start the backend separately with mock providers, then:

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

Use a dedicated test database: browser tests create synthetic accounts and records. The CI backend job runs API tests against MySQL 8.4, then applies/checks the migrations. It runs when you push; it has not been run in your GitHub account yet. See `docs/VERIFICATION.md` for what was actually verified during creation and the browser/runtime limitations.

## GitHub

No repository has been created or pushed during this milestone. The source ZIP intentionally excludes `.git` and dependencies. The commands below initialize a repository from the delivered source.

Create an **empty** GitHub repository named `sam-xr`, without an auto-generated README. From the extracted SAM-XR folder:

```bash
git init
git add .
git commit -m "Build SAM-XR search and research workspace"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/sam-xr.git
git push -u origin main
```

Replace `YOUR_USERNAME`. Authenticate using Git Credential Manager or `gh auth login`; never embed tokens in the remote URL. If Git asks for author identity, configure your own Git name and email. The `.gitignore` excludes secrets, virtual environments, installed dependencies, databases, build output and test reports. Review `git status` before pushing.

To open the same source in VS Code later:

```bash
git clone https://github.com/YOUR_USERNAME/sam-xr.git
cd sam-xr
code .
```

## Deployment

Deployment is **prepared, not provisioned**. FastAPI/MySQL cannot run as a static Sites frontend. Publishing only the UI would leave account and search APIs disconnected, so no misleading frontend-only live application is presented.

1. Provision managed MySQL; obtain a TLS connection and CA certificate if required.
2. Import the repository on Render using `render.yaml`. Supply production `DATABASE_URL`, `DATABASE_SSL_CA`, and your exact HTTPS frontend `CORS_ORIGINS`.
3. Import on Vercel with **Root Directory `frontend`**. Set `VITE_API_BASE_URL` to the Render API HTTPS origin (no `/api` suffix). Build with `npm run build`; output `dist`.
4. Tighten the Vercel CSP `connect-src` to your exact backend origin. If using a custom backend hostname, add that hostname before deployment.
5. Set final CORS origins on Render, then verify registration, saving, logout, and refresh persistence on the deployed URLs.

Full instructions and production gates: `docs/DEPLOYMENT.md`. The [Render Blueprint reference](https://render.com/docs/blueprint-spec) documents the included service configuration. Deployment costs and live API availability depend on your chosen accounts and plans.
