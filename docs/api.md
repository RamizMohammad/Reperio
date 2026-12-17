# API reference

The live, generated reference is served by the backend:

- Swagger UI: `/api/docs`
- ReDoc: `/api/redoc`
- OpenAPI JSON: `/api/openapi.json`

All endpoints are under `/api` except uploaded media, which is served at `/media/{key}`.
Requests and responses are JSON. Request bodies are validated strictly: unknown fields are
rejected with `422`.

## Authentication

`POST /api/auth/register` and `POST /api/auth/login` return `{ access_token, token_type, user }`.
Send the token as `Authorization: Bearer <token>`. Roles are `user`, `editor` and `admin`.
Editors can use `/api/admin/*`; deleting manuals, marking content verified and changing roles
need `admin`.

## Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness check |
| GET | `/api/home` | Home page sections (popular, recent, featured, common problems, stats) |
| GET | `/api/categories`, `/api/categories/{slug}` | Category tree and a category with its products and manuals |
| GET | `/api/manufacturers` | Manufacturers |
| GET | `/api/products`, `/api/products/{slug}` | Products (filter by category, manufacturer) and a product profile with specs and components |
| GET | `/api/tools`, `/api/parts` | Tool and part library |
| GET | `/api/problems`, `/api/problems/{slug}` | Common problems with linked manuals and flows |
| GET | `/api/assets/{slug}` | A diagram, 3D model or Lottie asset spec |
| GET | `/api/manuals` | Published manuals with filters: `category`, `manufacturer`, `product`, `difficulty`, `kind`, `verification`, `tool`, `sort`, `page`, `page_size` |
| GET | `/api/manuals/{slug}` | A published manual with its full content |
| POST | `/api/manuals/{slug}/view` | Count a view |
| GET | `/api/manuals/{slug}/related` | Related manuals |
| GET | `/api/troubleshooting`, `/api/troubleshooting/{slug}` | Troubleshooting flows |
| GET | `/api/search?q=` | Grouped search: products, manuals, flows, components, problems, error codes. Spelling tolerant; returns `corrected` when the query was adjusted |
| GET | `/api/search/suggest?q=` | Autocomplete suggestions |
| GET | `/api/contributions/public` | Accepted community contributions |

## Signed in

| Method | Path | Purpose |
|---|---|---|
| GET, PATCH | `/api/auth/me` | Current user; update name, password or preferences |
| GET | `/api/me/dashboard` | Ongoing, completed, saved, recent, counts |
| GET, PUT, DELETE | `/api/me/saved[/{slug}]` | Saved manuals |
| GET, PUT, DELETE | `/api/me/progress/{slug}` | Step progress, safety acknowledgements, completion |
| GET, POST, DELETE | `/api/me/collections[/{id}]` | Collections |
| PUT, DELETE | `/api/me/collections/{id}/manuals/{slug}` | Add or remove a manual in a collection |
| POST | `/api/contributions` | Submit a correction, tip, new manual idea or source |
| GET | `/api/contributions/mine` | Your submissions and their review state |

## Admin CMS (editor or admin)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/admin/overview` | Counts and items waiting for review |
| GET | `/api/admin/manuals`, `/api/admin/manuals/{slug}` | All manuals in any status, with revisions |
| POST | `/api/admin/manuals/validate` | Validate manual content without saving |
| POST | `/api/admin/manuals` | Create a manual (draft) |
| PUT | `/api/admin/manuals/{slug}` | Save a new revision |
| POST | `/api/admin/manuals/{slug}/status` | Move between draft, in_review, published, archived; set review status; publish a chosen revision |
| DELETE | `/api/admin/manuals/{slug}` | Delete (admin) |
| POST | `/api/admin/categories`, `manufacturers`, `products`, `tools`, `parts`, `problems` | Create or update by slug |
| GET | `/api/admin/products/{slug}` | Product with editable fields |
| GET, POST | `/api/admin/media` | List assets; create or update a diagram, model or Lottie spec |
| POST | `/api/admin/media/upload` | Upload an image, model or animation file (multipart) |
| GET, POST | `/api/admin/flows[/{slug}]` | Troubleshooting flows |
| GET | `/api/admin/contributions` | Submissions to moderate |
| POST | `/api/admin/contributions/{id}/review` | Accept, decline or mark in review, with a note |
| POST | `/api/admin/contributions/{id}/draft-manual` | Start a draft manual from a submission |
| GET | `/api/admin/users`, POST `/api/admin/users/{id}/role` | Users and roles (admin) |

## Errors

Errors use FastAPI's shape: `{ "detail": "..." }`, or for validation errors a list of
`{ loc, msg, type }`. Status codes: `400` bad input, `401` not signed in, `403` wrong role,
`404` not found, `409` conflicting state (for example an invalid status change), `413` upload
too large, `422` validation failed.
