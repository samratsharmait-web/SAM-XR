# Deployment guide

## Current delivery status

Source, production builds, migration and configuration are prepared. No GitHub repository, Vercel project, Render service or managed MySQL database has been provisioned in your account. No real API keys have been used. Do not treat a local successful build as a deployed service.

## Render backend

1. Push the repository to GitHub and connect it to Render.
2. Create a Blueprint from the root `render.yaml`, or create a Python web service with Root Directory `backend`.
3. Build: `pip install -r requirements.txt`.
4. Start: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-access-log`.
5. Health path: `/ready` (checks the database schema is available). `/health` is liveness only.
6. Set the environment values below. Add a managed MySQL CA certificate as a secret file and set `DATABASE_SSL_CA` to its path where required. Database connectivity is outbound from the backend, never from React.

| Variable | Required value |
|---|---|
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | `mysql+pymysql://USER:URL_ENCODED_PASSWORD@HOST:PORT/nail?charset=utf8mb4` |
| `DATABASE_SSL_CA` | Provider CA certificate file path; configure verified TLS per provider requirements |
| `JWT_SECRET` | Generated random value, at least 32 characters; persistent across restarts |
| `CORS_ORIGINS` | Exact HTTPS frontend origins separated by commas; no wildcard |
| `SEARCH_PROVIDER` | `mock` or `brave` |
| `BRAVE_API_KEY` | Required when selecting `brave` |
| `AI_PROVIDER` | `mock` or `openai` |
| `OPENAI_API_KEY` | Required when selecting `openai` |
| `OPENAI_MODEL` | Model available to your OpenAI account |
| `JWT_EXPIRE_MINUTES` | Default 60 |
| `RATE_LIMIT_PER_MINUTE` | Default 90 per client IP/process |
| `AUTH_RATE_LIMIT_PER_MINUTE` | Default 10 per client IP/process |

The bundled blueprint performs migrations at startup for single-instance simplicity. For larger deployments, use a controlled migration/release job so instances do not race to change the schema. Run migrations with a migration account; give the runtime account only the application privileges it needs afterward.

## Vercel frontend

1. Import the same GitHub repository. Root Directory: `frontend`.
2. Framework: Vite. Install: `npm ci`. Build: `npm run build`. Output: `dist`.
3. Set `VITE_API_BASE_URL=https://YOUR-SERVICE.onrender.com`, with no `/api` suffix and no trailing slash.
4. Rebuild after changing Vite environment variables; they are compiled into the frontend.
5. The shipped Vercel config rewrites client-side routes to `index.html`. Security headers deny framing and unsafe object embedding.
6. Replace the example wildcard `https://*.onrender.com` in CSP `connect-src` with your exact backend origin. Add your custom HTTPS origin if applicable. Local Nginx uses a same-origin `/api` proxy and a stricter same-origin CSP.
7. Set the final Vercel/custom-domain origin in Render `CORS_ORIGINS`. If you enable preview deployments, explicitly add the particular preview origins you trust; do not use a broad credentialed wildcard.

## Database

Use managed MySQL 8.x with utf8mb4, verified TLS, automated backups and tested restore. Provision the database before the API. Apply `alembic upgrade head`, then `alembic check`. Check migration SQL against a staging MySQL database before production.

Create future migrations using:

```bash
cd backend
alembic revision --autogenerate -m "Describe the schema change"
# Review the generated operations, particularly data loss and indexes.
alembic upgrade head
```

The development fallback and local tests ran on SQLite. MySQL service tests are configured in GitHub Actions, but were not run on a MySQL server in the build environment. Do not skip that CI/staging gate.

## Production verification

On the actual deployed origins, verify: HTTPS and CORS, `/ready`, create account, logout revocation, login, search, a saved result, an AI note with sources, journey branching, workspace persistence after refresh, history opt-out and clearing, and password-change session revocation. Test 375, 390, 768 and 1440 px layouts with the included browser suite.

Configure provider billing limits and shared rate limiting before opening a public endpoint with paid credentials. Consider anonymous search quotas and authenticated AI limits. The app is currently single-worker. In-memory follow-up contexts are lost on restart and are intentionally temporary.

## Known production work beyond the starter

Email verification/recovery/MFA, distributed context/limiting, user-facing pagination for large collections, load testing, dependency/security audit, monitoring/alerts, robust query logging/redaction policies, abuse handling and provider-use compliance require a deployment-specific implementation/review. There is no background crawler or full-page retriever. The front page's topic suggestions are not a live trending feed.

Reference: [Render Blueprint specification](https://render.com/docs/blueprint-spec).
