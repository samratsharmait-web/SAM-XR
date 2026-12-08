# Open SAM-XR in VS Code

This is the inspection/rename milestone. Search still uses labeled demo fixtures by default; SAM-XR's crawler and index will be built next. Read `docs/MILESTONE-1.md` before describing the project as an independent search engine.

1. Extract this ZIP and open the `SAM-XR` folder in VS Code.
2. Follow **Start here — Windows / VS Code** in `README.md`.
3. Backend: create/activate `backend/venv`, install requirements, copy the env example, generate a JWT secret, migrate the database, and start Uvicorn.
4. Frontend: `cd frontend`, `npm install`, then `npm run dev`.
5. Open http://localhost:4173 and create your own account. There is no shared default password.

No paid keys are needed. Demo mode is intentionally labeled and does not fetch the internet. Optional SQLite allows immediate development without a database service; choose MySQL for the requested production stack.

- Full startup, MySQL and GitHub commands: `README.md`.
- Hosting instructions: `docs/DEPLOYMENT.md`.
- Completed checks and untested areas: `docs/VERIFICATION.md`.
- Architecture and API details: `docs/ARCHITECTURE.md`, `docs/API.md`.

The application has not been deployed into your GitHub, Vercel or Render accounts. Configuration and exact commands are included.
