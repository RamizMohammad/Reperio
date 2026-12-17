# Design direction and system

## Direction: "engineering editorial"

Reperio should read like a well-typeset service manual that happens to be interactive: calm
paper-white surfaces, ink-dark text, precise hairline rules, technical drawings in a single line
weight, and colour reserved for meaning (action, caution, danger, verified).

Avoided on purpose: glassmorphism, decorative gradients, oversized empty cards, rounded
containers around everything, motion that does not explain something.

## Tokens

| Token | Value | Use |
|---|---|---|
| `paper` | `#F6F5F1` | page background |
| `surface` | `#FFFFFF` | panels that hold content |
| `ink` | `#111827` | primary text, diagram strokes |
| `graphite-600/400/200` | `#4B5563 / #9CA3AF / #E5E7EB` | secondary text, rules |
| `signal` | `#1D4ED8` | interactive elements, focus, highlighted component |
| `caution` | `#B45309` on `#FEF3C7` | warnings |
| `danger` | `#B91C1C` on `#FEE2E2` | hazards, gates |
| `verified` | `#047857` on `#D1FAE5` | verified content and sourced values |
| `blueprint` | `#EEF2FF` | diagram canvas |

Typography: **Source Serif 4** for display headings (editorial), **IBM Plex Sans** for UI and
body, **IBM Plex Mono** for model numbers, part references, values and step numbers.
Type scale (rem): 0.75, 0.875, 1, 1.125, 1.375, 1.75, 2.25, 3, 4.

Spacing: 4px base (Tailwind default). Radii: 2px for controls, 6px for panels, never pill-shaped
cards. Borders: 1px `graphite-200`; emphasis uses a 2px left rule rather than a filled box.
Shadows: one soft level for floating layers (menus, dialogs) only.

## Components

Primitives: `Button` (primary, secondary, ghost, danger), `Badge` (difficulty, safety, verification),
`Field`/`Input`/`Select`/`Textarea`, `Tabs`, `Skeleton`, `EmptyState`, `ErrorState`, `Dialog`,
`Disclosure`, `Kbd`, `Meter`.

Domain components: `ManualCard`, `ProductCard`, `CategoryTile`, `SpecTable` (with verification
marks), `ToolList`, `PartList`, `HazardPanel`, `SafetyGate`, `StepPlayer`, `ProgressRail`,
`DiagramViewer`, `ModelViewer`, `FlowRunner`, `ComponentExplorer`.

## Motion

- Framer Motion for route transitions (fade + 8px rise, 180ms) and step transitions.
- Diagram animation is driven by `DiagramSpec.sequences`: each frame sets highlights and
  per-element transforms; the engine tweens between frames. Play/pause/replay/scrub controls.
- `prefers-reduced-motion`: transitions become instant, sequences show a static frame list.

## Accessibility

WCAG 2.2 AA contrast on all text tokens; visible focus rings (`signal`); every diagram element
with a label is focusable and announced; keyboard step navigation (←/→, `c` to complete);
progress announced through a live region; touch targets ≥ 44px on mobile.
