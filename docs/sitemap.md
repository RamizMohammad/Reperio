# Sitemap and routes

## Public

| Route | Page | Notes |
|---|---|---|
| `/` | Home | Hero + universal search, categories, popular manuals, common problems, how it works, featured guides, recent, community |
| `/explore` | Explore | All categories, filters (manufacturer, difficulty, type, verification), sort, grid/list |
| `/c/:category` | Category landing | Intro, subcategories, popular products, common failures, manuals |
| `/p/:product` | Product profile | Overview, specs with verification badges, component explorer, manuals, problems, related |
| `/m/:manual` | Manual overview | Objective, difficulty, time, safety class, tools, parts, safety, references, revision |
| `/m/:manual/step/:n` | Step player | Visual step layout, diagram/animation, progress rail, completion |
| `/m/:manual/complete` | Completion | Final checks, testing, expected condition, maintenance |
| `/troubleshoot` | Troubleshooting index | Guided flows by problem |
| `/troubleshoot/:flow` | Flow runner | Branching questions, possible causes, linked procedures |
| `/problems/:slug` | Problem | A common problem with its manuals and troubleshooting flows |
| `/search?q=` | Search | Grouped results: products, manuals, flows, components, problems |
| `/safety` | Safety principles | Hazard classes, gates, when to call a professional |
| `/about`, `/contribute` | About / Contribution guide | |
| `/login`, `/register` | Auth | |

## Signed in

| Route | Page |
|---|---|
| `/dashboard` | Overview: ongoing repairs, saved, recent |
| `/dashboard/saved`, `/dashboard/history`, `/dashboard/collections`, `/dashboard/contributions`, `/dashboard/settings` | Dashboard sections |
| `/contribute/new` | Submit guide / correction / report / product info |

## Admin (editor or admin role)

| Route | Page |
|---|---|
| `/admin` | Content overview, review queue counts |
| `/admin/manuals`, `/admin/manuals/:id` | Manual list; structured editor with live preview, steps reorder, revisions, publish/archive |
| `/admin/catalog` | Categories, manufacturers, products, tools, parts |
| `/admin/media` | Upload images, Lottie, glTF; create diagram assets |
| `/admin/flows`, `/admin/flows/:id` | Troubleshooting flow editor |
| `/admin/submissions` | Community moderation and verification |

## API (prefix `/api`)

See `api.md` for the full list; FastAPI also serves OpenAPI at `/api/docs`.
