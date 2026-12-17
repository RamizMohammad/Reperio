# Data model

## Relational entities

| Table | Key columns | Notes |
|---|---|---|
| `users` | id, email (unique), password_hash, display_name, role (`user`/`editor`/`admin`) | |
| `categories` | id, slug, name, parent_id → categories, icon, intro, sort_order | Two levels used: category → subcategory |
| `manufacturers` | id, slug, name, website | |
| `products` | id, slug, name, manufacturer_id, category_id, model_number, overview, specifications (JSON), components (JSON), aliases (JSON), diagram_asset_id | Component explorer reads `components` + diagram |
| `tools` | id, slug, name, purpose, specification, icon, image_key, alternatives (JSON) | |
| `parts` | id, slug, name, reference_number, function, compatibility, replacement_info, image_key | |
| `media_assets` | id, slug, kind (`image`/`diagram`/`lottie`/`model3d`), title, storage_key, mime, spec (JSON), alt, credit | Diagram and 3D specs live in `spec` |
| `problems` | id, slug, title, description, category_id, symptoms (JSON), error_codes (JSON) | Linked to manuals and flows |
| `manuals` | id, slug, kind, product_id, category_id, status, verification, difficulty, est_minutes_min/max, safety_level, step_count, title, summary, published_revision_id, author_id, view_count | Columns denormalised from the published revision for filtering |
| `manual_revisions` | id, manual_id, number, content (JSON `ManualContent`), change_note, author_id, created_at | Immutable |
| `manual_problems` | manual_id, problem_id | |
| `troubleshooting_flows` | id, slug, title, problem_id, product_id, category_id, status, spec (JSON `FlowSpec`), revision | |
| `saved_manuals` | user_id, manual_id | |
| `view_history` | user_id, manual_id, viewed_at | Recently viewed |
| `repair_progress` | user_id, manual_id, revision_number, completed_steps (JSON), current_step, status, started_at, completed_at | Ongoing + history |
| `collections`, `collection_items` | user collections of manuals | |
| `contributions` | id, user_id, kind, manual_id, product_id, title, body, payload (JSON), status, reviewer_id, review_note | Moderation workflow |
| `search_documents` | id, kind, ref_slug, title, subtitle, body, keywords, url | Rebuilt on publish |

JSON columns are `JSONB` on PostgreSQL and `JSON` elsewhere.

## Content documents

### ManualContent (one per revision)

```
title, summary, problem_description, objective
kind: repair | maintenance | disassembly | reassembly | inspection
difficulty: beginner | moderate | advanced | expert
estimated_minutes: {min, max}
skill_level, safety_level: low | moderate | high | restricted
safety:
  hazards[]: {type: electrical|battery|mechanical|chemical|thermal|pressure|vehicle, text}
  ppe[], isolation[] (shutdown/isolation procedure), warnings[]
  gates[]: {id, title, text, requires: acknowledge | qualification}
tools[]: {tool, quantity, purpose, notes, alternatives[]}
parts[]: {part, quantity, notes}
prerequisites[]
steps[]: RepairStep
completion: {final_checks[], testing_procedure[], expected_condition, verification_tests[],
             post_repair_issues[], maintenance[]}
specifications[]: {label, value, verification: sourced|requires_verification, source}
references[]: {title, publisher, url, accessed}
scope: what this manual covers and explicitly does not
```

### RepairStep

```
title, objective, description, details (expandable)
visual: {asset, view, sequence, caption}      # diagram asset + optional animation sequence
highlighted_components[]                        # diagram element ids
tools[]                                         # tool slugs
warnings[]: {level: caution|danger|note, text}
expected_result, verification, troubleshooting[]
```

### DiagramSpec (media_assets.spec, kind=diagram)

```
viewBox, note ("Schematic, not to scale")
layers[]: {id, name, visible}
elements[]: {id, layer, label?, shape: rect|circle|ellipse|path|line|polyline|text,
             attrs{…}, role: body|part|fastener|fluid|hazard|annotation, component?,
             explode?: {dx, dy}}
callouts[]: {target, x, y, text}
views[]: {id, label, layers[]}                  # alternative angles / before-after
sequences[]: {id, title, frames[]: {duration, caption, highlight[], hidden[],
              transforms{elementId: {dx, dy, rotate, scale, opacity}}}}
```

### FlowSpec (troubleshooting)

```
start: node id
nodes:
  <id>: {type: question, text, help, answers[]: {label, next}}
  <id>: {type: outcome, title, likelihood: possible|likely, explanation,
         manuals[] (slugs), next_steps[], professional: bool}
```

Validation rejects missing targets, unreachable nodes and cycles.

## Revision lifecycle

`draft → in_review → published → archived`. Saving creates revision N+1 (draft content).
Publishing copies the selected revision's facts into `manuals` columns, sets
`published_revision_id`, and rebuilds that manual's search documents. Community submissions
create `contributions`; an editor converts an approved guide into a draft manual with
`verification = community` until it is technically verified.
