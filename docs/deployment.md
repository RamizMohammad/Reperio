# Setup and deployment

## Run everything with Docker Compose

1. Copy the environment template, then set the two required secrets in `.env`,
   `REPERIO_SECRET_KEY` and `POSTGRES_PASSWORD`. Compose stops with "required variable ... is
   missing a value" if either is empty.
   ```bash
   cp .env.example .env
   python3 -c "import secrets; print(secrets.token_urlsafe(48))"   # paste as REPERIO_SECRET_KEY
   ```
2. Build and start:
   ```bash
   docker compose up -d --build
   ```
3. Open `http://localhost:8080` (or the `WEB_PORT` you set). API docs are at `/api/docs`.
4. Create the first admin:
   ```bash
   docker compose exec backend python -m app.cli create-user --email you@example.com --name "Your name" --role admin
   ```

What starts:

| Service | Purpose |
|---|---|
| `postgres` | PostgreSQL 16, data in the `pgdata` volume |
| `backend` | FastAPI on port 8000 (internal). Runs `alembic upgrade head` on start, then loads the sample library when `REPERIO_SEED_ON_START=true` (idempotent) |
| `web` | nginx serving the built frontend, proxying `/api` and `/media` to the backend; starts once the backend is healthy |

Uploaded media goes to the `mediadata` volume. To use AWS S3 or another S3-compatible service
instead, set `REPERIO_STORAGE_BACKEND=s3` and the `REPERIO_S3_*` values in `.env`; the bucket is
created if it doesn't exist.

The backend refuses to start with `REPERIO_ENV=production` and the default secret key.

## Behind an existing reverse proxy

Point your proxy at the `web` container's port. Forward `Host`, `X-Forwarded-For` and
`X-Forwarded-Proto`. Allow request bodies of at least `REPERIO_MAX_UPLOAD_MB` (default 25 MB)
for media uploads. If you terminate TLS there, nothing else changes.

## Local development without Docker

Backend (Python 3.12):
```bash
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
export REPERIO_DATABASE_URL=sqlite:///./reperio.db   # or a PostgreSQL URL
alembic upgrade head
python -m app.cli seed
python -m app.cli create-user --email you@example.com --role admin
uvicorn app.main:app --reload
pytest
```

Frontend (Node 20):
```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api and /media to VITE_DEV_API_TARGET
npm run build      # type-checks and writes dist/
```

## Configuration

Every backend setting is an environment variable with the `REPERIO_` prefix:

| Variable | Default | Notes |
|---|---|---|
| `REPERIO_ENV` | `development` | `production` enforces a real secret key |
| `REPERIO_DATABASE_URL` | `postgresql+psycopg://reperio:reperio@localhost:5432/reperio` | SQLite works for development |
| `REPERIO_SECRET_KEY` | none safe | At least 16 characters; signs access tokens |
| `REPERIO_ACCESS_TOKEN_MINUTES` | `720` | Token lifetime |
| `REPERIO_CORS_ORIGINS` | local dev origins | JSON list |
| `REPERIO_LOG_LEVEL`, `REPERIO_LOG_JSON` | `INFO`, JSON on | Structured logs to stdout |
| `REPERIO_STORAGE_BACKEND` | `local` | `local` or `s3` |
| `REPERIO_LOCAL_MEDIA_DIR` | `./media-data` | For `local` storage |
| `REPERIO_S3_ENDPOINT_URL`, `REPERIO_S3_BUCKET`, `REPERIO_S3_ACCESS_KEY`, `REPERIO_S3_SECRET_KEY`, `REPERIO_S3_REGION` | | For `s3` storage; the bucket is created if missing |
| `REPERIO_MAX_UPLOAD_MB` | `25` | Upload size limit |
| `REPERIO_SEED_ON_START` | `false` | Load the YAML library at startup |
| `REPERIO_CONTENT_DIR` | `./content` | Where the YAML library lives |

## Content

Sample manuals, assets and flows live as YAML in `backend/content/`. `python -m app.cli seed`
loads them; running it again updates changed items without duplicating them. Content edited in
the admin CMS is stored as database revisions; the YAML is only the starting library.

## Backups

Back up the `pgdata` volume (or `pg_dump`) and the `mediadata` volume, or your S3 bucket. Manual history is kept as
immutable revisions in the database, so a database backup covers all content.
