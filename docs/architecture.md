# Reperio architecture

Reperio is an interactive repair-manual platform. Manuals are structured documents stored in a
database and rendered by a generic viewer, so new manuals never require frontend code changes.

## System overview

```
            ┌────────────── nginx (reverse proxy, :80) ──────────────┐
 browser ──▶│  /            → frontend static build (React SPA)       │
            │  /api/*       → backend (FastAPI, :8000)                │
            │  /media/*     → backend media route (object storage)    │
            └────────────────────────────────────────────────────────┘
                                 │
                 ┌───────────────┼────────────────┐
                 ▼               ▼                ▼
            PostgreSQL     volume / S3       content/ (YAML seed
           (structured     (images, Lottie,   library, loaded by
             content)       glTF, uploads)    `reperio seed`)
```

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind, Framer Motion, React Three Fiber, lottie-react, TanStack Query | Public site, manual viewer, diagram/3D viewer, troubleshooting runner, dashboard, admin CMS |
| Backend | FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, PyJWT | REST API, auth, content validation, revisions, search, moderation |
| Database | PostgreSQL 16 (JSONB, pg_trgm) | All structured content and user data |
| Media | Local disk (a Docker volume in compose) by default, or any S3-compatible object storage | Uploaded images, Lottie JSON, glTF models |
| Edge | nginx | TLS termination point, static files, proxying, caching headers |

## Backend modules

```
backend/app
├── main.py            app factory, middleware, routers
├── config.py          environment-based settings (pydantic-settings)
├── db.py              engine/session, JSON→JSONB variant
├── logging.py         structured JSON logging + request ids
├── models/            SQLAlchemy entities (see data-model.md)
├── schemas/           Pydantic API + content schemas (ManualContent, DiagramSpec, FlowSpec)
├── services/          auth, search, manuals (revisions/publishing), flows, storage, seed
└── api/               routers: auth, catalog, manuals, troubleshooting, search, me, contributions, media, admin
```

Design rules:

- **Content is data.** A manual is a `ManualContent` document (validated by Pydantic) stored as a
  revision. Diagrams are `DiagramSpec` JSON documents rendered by a generic SVG engine.
  Troubleshooting flows are `FlowSpec` graphs validated for dangling or unreachable nodes.
- **Revisions are immutable.** Editing creates a new revision; publishing points the manual at a
  revision. The public API only ever serves the published revision.
- **Verification is explicit.** Every manual has a `verification` state (`verified`,
  `community`, `unreviewed`). Every specification value carries `verification`
  (`sourced` or `requires_verification`) and an optional source reference.
- **Search is a service boundary.** `services/search.py` builds a denormalised
  `search_documents` table on publish. On PostgreSQL it ranks with `pg_trgm` similarity plus
  prefix matching; on other engines (tests) it falls back to an in-process fuzzy scorer.
  Swapping in OpenSearch/Meilisearch only touches this module.
- **AI is a future boundary.** `services/ai.py` defines the interface (`answer`, `match_symptoms`)
  and a disabled default. Any future implementation must return citations to stored manuals and
  label output as generated, never as verified procedure.

## Frontend modules

```
frontend/src
├── app/               router, providers, layout shell
├── lib/               api client, auth context, query hooks, types, progress store
├── design/            tokens + primitive components (Button, Badge, Field, Tabs, Skeleton …)
├── features/
│   ├── search/        universal search box, autocomplete, results
│   ├── catalog/       categories, products, component explorer
│   ├── manual/        manual viewer, step player, safety gate, progress rail
│   ├── diagram/       DiagramViewer (SVG engine), ModelViewer (R3F), LottiePlayer
│   ├── troubleshoot/  flow runner
│   ├── dashboard/     saved, history, progress, collections, contributions
│   └── admin/         CMS: manual editor with live preview, catalog editors, flows, moderation
└── pages/             route components composing features
```

## Security

- Passwords hashed with scrypt (stdlib, per-user salt, constant-time compare).
- JWT access tokens (HS256, short lived) sent as `Authorization: Bearer`.
- Role-based access: `user`, `editor` (author/review content), `admin` (everything).
- All writes validated by Pydantic; content documents are size-limited.
- Uploads restricted by MIME allow-list and size; object keys are generated server-side.
- CORS limited to configured origins; security headers set by nginx.

## Deployment

`docker compose up` starts postgres, backend (runs migrations and optional seed on start),
and nginx serving the built frontend. See `deployment.md`.
