# ADR-014 — Icons

**Date:** 2026-09-14
**Status:** Accepted
**Deciders:** Helix DS team

Merged 2026-12-05: absorbs ADR-017 (icon stroke rule).

## Context

Icons were rendered and typed inconsistently across Helix:

- **Coupled to Tabler by type.** `Icon`'s prop was typed `icon: TablerIcon`, imported from
  `@tabler/icons-react` — and the same type was duplicated in 10 consumer files (`Input`, `Chip`,
  `FAB`, `Button`, `IconButton`, `NavItem`, `Badge` and `Toast` among them). A consumer with its own
  icon set (brand glyphs, another open-source set) had no way to pass it through `icon`/`iconEnd`.
  Yet `Icon.tsx` was never Tabler-specific in behavior: it only reads `size`, `stroke`, `color` and
  `className` off the component it receives. The coupling lived entirely in the type.
- **Stroke tuned in the wrong unit.** Tabler icons draw on a fixed `viewBox="0 0 24 24"`, so the
  `stroke` attribute is in viewBox units and the line a user actually sees is:

  ```
  real px = stroke × size / 24
  ```

  The previous scale, tuned in `stroke` units, let the real line drop to **1.0px at 12px** (Badge)
  and ~1.1px at 14px (Chip) — visibly weaker than the semibold text beside it — and it lived in
  three places that had drifted apart.

## Decision

### 1. Every icon renders through the `Icon` component

`Icon` (`packages/core/src/components/Icon/`) is the single, mandatory wrapper every component
renders an icon through (root `CLAUDE.md` rule 2). `pnpm verify:icons` enforces it: it checks that
every icon renders *through* `Icon`, whatever icon set is passed to it.

### 2. Library-agnostic typing

**`Icon`'s `icon`/`iconEnd` props are typed structurally, not by importing Tabler's type.**
`HelixIconComponent` (`Icon.types.ts`) describes exactly the prop shape `Icon.tsx` consumes —
`size?`, `stroke?`, `color?`, plus standard `React.SVGProps<SVGSVGElement>` passthrough — with no
import from `@tabler/icons-react`. Every Tabler icon already satisfies this shape, so no existing
usage changes. Tabler remains the **documented default set** (Storybook, `Icon.doc.ts`,
`contracts/components/Icon.json`'s `iconStyle`); only the hard type dependency is removed.

**Sites that duplicated `TablerIcon` import `HelixIconComponent` from `../Icon` instead** — one
canonical definition instead of 10 copies.

**`createIconAdapter` covers icon sets with an incompatible prop dialect.** Not every set speaks
`size`/`stroke`/`color` — Lucide uses `strokeWidth`, some filled/solid sets have no stroke at all.
`Icon/createIconAdapter.ts` wraps a foreign icon component into `HelixIconComponent` shape via a
prop-name mapping (`strokeProp`/`sizeProp`/`colorProp`, `strokeProp: false` when the set has no
stroke). A set that already matches the shape needs no adapter — it's an escape hatch, not the
primary path.

### 3. The stroke rule

1. **The rule is defined in real rendered px, per icon size**, not in `stroke` units:

   | Icon size | Line width on screen |
   |-----------|----------------------|
   | 12        | 1.3px                |
   | 14        | 1.4px                |
   | 16        | 1.5px                |
   | 18        | 1.5px ¹              |
   | 20        | 1.7px                |
   | 24        | 1.8px                |
   | 28        | 2.0px                |
   | 32        | 2.2px                |
   | 36        | 2.4px                |
   | 40        | 2.8px                |

   ¹ 18px is IconButton's default (`m`) icon size; next to Button's 16px / 1.5px icons, 1.6px
   read visibly heavier, so 16 and 18 share 1.5px.

   These are the only numbers anyone designs or edits. The SVG `stroke` attribute is an internal
   conversion done in code — never documented as a design value.

2. **One source of truth:** `ICON_STROKE_PX_BY_SIZE` in
   `packages/core/src/components/Icon/iconStroke.ts`. `iconStrokeForSize(size)` turns it into the
   SVG attribute, interpolates px linearly for sizes between rungs, and keeps the edge rung's
   proportions outside 12–40. Both are exported from `@helixds/react`.

3. **Automatic, never per call site.** `Icon` applies `iconStrokeForSize(size)` whenever `stroke`
   isn't passed. Components never pass `stroke` to make an icon heavier or lighter — they pick a
   `size`, the rule does the rest.

4. **Changing icon weight** — edit the px values in `ICON_STROKE_PX_BY_SIZE`, then update this table
   and `contracts/components/Icon.json` → `iconStyle.helixStrokeRule` to match. Nothing else.
   Constraints on any new table:
   - real px must never decrease as size grows (a bigger icon is never thinner);
   - the line grows faster as icons get larger: +0.1px per step up to 24px, +0.2px per 4px from
     24 to 36, +0.4px from 36 to 40 — a large icon with a thin line reads as a wireframe, not a symbol;
   - check the smallest rung against the text it sits next to (Badge 12px, Chip 14px) — that's where
     the rule is felt first.

5. **Allowed one-off overrides** — only when the icon *is* the whole signal of a control, at least as
   thick as the rule at that size, with a comment at the call site. Today: Checkbox's
   checkmark/minus (`stroke={3}` at 12px = 1.5px real).

## Consequences

- **Positive:** a consumer can pass their own icon set through every Helix component's
  `icon`/`iconEnd` prop without forking `Icon.tsx` or any component that renders one.
- **Positive:** the icon type constraint lives in exactly one file (`Icon.types.ts`) — future
  icon-shape changes are a one-file edit.
- **Positive:** Badge/Chip icons gain ~30% real weight; the line grows steadily from 1.3px to 2.8px.
  One edit to `ICON_STROKE_PX_BY_SIZE` re-weights every icon in the system, and the Icons browser
  story imports `iconStrokeForSize` instead of keeping its own copy.
- **Neutral:** Figma icon masters (24×24) use 1.8, and every icon instance inside a component carries
  the real px for its display size as a `strokeWeight` override.
- **Neutral:** `<helix-icon>` (Web Components, ADR-015) can't import `@helixds/react`, so it keeps a
  copy of the px table — keep it in sync when the table changes.
- **Negative:** `createIconAdapter` only maps prop *names*, not deeper rendering differences (a set
  that renders multi-color icons, or whose `size` expects a string like `'1em'`) — those need a
  purpose-built wrapper.

## Contracts affected

Amended: `contracts/components/Icon.json` (`props[0].icon` description, `interop` note,
`iconStyle.helixStrokeRule`).
