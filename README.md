# Reperio

An interactive repair-manual platform: structured, visual, step-by-step procedures for
electronics, appliances, vehicles and machinery, with guided troubleshooting, animated diagrams,
progress tracking and an admin CMS.

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion, React Three Fiber
- **Backend:** FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL
- **Infra:** Docker Compose, nginx; media on a volume or any S3-compatible storage

## Quick start

```bash
cp .env.example .env        # then set REPERIO_SECRET_KEY and POSTGRES_PASSWORD (required)
docker compose up -d --build
docker compose exec backend python -m app.cli create-user --email you@example.com --role admin
```

Open http://localhost:8080. API docs are at `/api/docs`. Development without Docker,
configuration and backups are in [Setup and deployment](docs/deployment.md).

## Docs

- [Architecture](docs/architecture.md)
- [Sitemap and routes](docs/sitemap.md)
- [Design system](docs/design-system.md)
- [Data model](docs/data-model.md)
- [Implementation plan](docs/plan.md)
- [API reference](docs/api.md)
- [Setup and deployment](docs/deployment.md)
