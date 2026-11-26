# Badminton court booking

Book Court 1 for 60 or 90 minutes, starting on the hour from 08:00 and ending by 22:00. Times are court-local. PostgreSQL prevents overlapping bookings. The page reloads the selected date’s bookings on refresh.

## Release migration

Before deploying the new backend, run `backend/migration_90_minutes.sql` on the existing database with a role that can install `btree_gist` and alter the table. The migration is transactional and can be rerun. Existing bookings receive a 60-minute duration. Back up the database before migrating. `python -m init_db` creates the schema and applies the migration for a new database.

Deploy the backend after the migration, then deploy the frontend. The old frontend continues to send 60-minute bookings to the new backend. The new frontend disables 90-minute booking until the API advertises support, preventing a new request from being silently treated as 60 minutes by the old API. Keep the migrated schema in place during a backend rollback.

## Run locally

Use Node.js 20.9+ with npm, Python 3.12, and an empty local PostgreSQL database. Use [.env.example](.env.example) as a reference. Put `DATABASE_URL` with your local connection string in `backend/.env` and put `API_URL=http://127.0.0.1:8000` in `frontend/.env.local`.

Start the backend from the repository root in PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m init_db
.\.venv\Scripts\python -m uvicorn main:app --port 8000
```

On macOS or Linux, use `.venv/bin/python` for the last three commands. Schema setup is safe to rerun and uses [backend/schema.sql](backend/schema.sql).

Start the frontend in a second terminal from the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`.

## Test locally

- Pick a different date and an available time, then select **Book Court 1**. Refresh and confirm the date stays selected and the saved time appears under **Booked times** and is disabled in the time picker.
- With both services running against a disposable database, run `python backend/smoke_test.py` from the repository root. It leaves one test booking and checks a persisted read, slot validation, and duplicate rejection, including two simultaneous requests with exactly one `201` and one `409`.
- In `frontend`, run `npm run build` to verify the production build.

## Configuration for manual deployments

| Service | Root directory | Environment variable |
| --- | --- | --- |
| Next.js | `frontend` | `API_URL` is the FastAPI base URL reachable from the Next.js server. It is read at request time. |
| FastAPI | `backend` | `DATABASE_URL` is the PostgreSQL URI for the selected database. Set any provider-required TLS parameters in the URI. |

Apply the schema once to each database with `python -m init_db` from `backend`, or run `schema.sql` as the PostgreSQL role the app will use. Keep `DATABASE_URL` in the backend environment.

- **Vercel + Railway + Supabase**. Set Vercel’s root directory to `frontend` and point `API_URL` to the Railway HTTPS URL. Set Railway’s root directory to `backend` with start command `python -m uvicorn main:app --host 0.0.0.0 --port "$PORT"`. Use the Supabase Postgres connection URI for `DATABASE_URL`. Use the session pooler if the backend needs IPv4. [Supabase connection options](https://supabase.com/docs/guides/database/connecting-to-postgres)
- **Rivtor + managed Postgres**. Use the same service directories and environment variables with the Rivtor backend and PostgreSQL URLs. The frontend uses `npm ci`, `npm run build`, and `npm start`. The backend uses `pip install -r requirements.txt` and `python -m uvicorn main:app --host 0.0.0.0 --port "$PORT"`, where `PORT` is the backend service port.
