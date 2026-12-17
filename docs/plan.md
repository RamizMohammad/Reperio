# Implementation plan

| Phase | Scope | Status |
|---|---|---|
| 1 | Architecture, sitemap, design direction, data model (this folder) | done |
| 2 | Design tokens, primitives, layout shell | done |
| 3 | Public frontend: home, explore, category, product, search | done |
| 4 | Backend: settings, models, migrations, auth, catalog/manual/search APIs | done |
| 5 | Content engine: ManualContent/DiagramSpec/FlowSpec schemas, revisions, seed loader, sample library | done |
| 6 | Manual viewer: overview, safety gates, step player, progress, completion | done |
| 7 | Diagram engine (SVG layers, zoom/pan, highlight, explode, sequences), 3D viewer, Lottie | done |
| 8 | Admin CMS: manual editor with live preview, catalog, media, flows, moderation | done |
| 9 | Auth UI, dashboard: saved, history, progress, collections, contributions | done |
| 10 | Tests, Docker Compose, nginx, env template, deployment docs | done; frontend not yet type-checked or built, Compose not yet run |

## Sample library (accurately scoped, sourced)

1. Electronics — cleaning alkaline battery leakage from a remote control's battery compartment (Energizer guidance).
2. Laptop — replacing a memory module in a Lenovo ThinkPad T480 (Lenovo HMM, iFixit guide 139943).
3. Home appliance — cleaning the drain pump of a Bosch WAU28PS9SN washing machine (Bosch instruction manual 9001539473).
4. Mechanical — measuring bicycle chain wear (Park Tool).
5. Automotive — checking and setting tyre pressure and tread depth (NHTSA).

Any manufacturer value that could not be confirmed from a cited source is marked
`requires_verification` and shown with a warning badge.
