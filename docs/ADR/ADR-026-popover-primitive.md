# ADR-026 — Popover primitive: native `popover="manual"`, hand-rolled dismiss and placement

**Date:** 2026-12-05
**Status:** Accepted
**Deciders:** Helix DS team (owner's decision 2026-12-05: build Popover; token option B from the preview)

## Context

Three contracts (Modal, SidePanel, Tooltip) sent people to a `Popover` that didn't exist: floating content
that is interactive — links, buttons, a short form — and doesn't block the page. Tooltip can't hold it (read-
only text, ADR-008), Modal and SidePanel block the whole page (ADR-010), Menu is a listbox (ADR-013). Per
[ADR-001](ADR-001-primitive-foundation.md) a component with no native element needs its own ADR and an
explicit primitive choice before it's built.

HTML now has one: the `popover` attribute. It puts the element in the browser's top layer (no z-index, no
portal, never clipped by an `overflow: hidden` ancestor) and, in `auto` mode, closes it on Escape and on a
click outside.

## Decision

**The content is a native `popover="manual"` element; Helix handles dismiss and position itself.**

- **`manual`, not `auto`.** With `auto`, a click on the trigger first light-dismisses the open popover (the
  trigger is outside it) and then the trigger's own click opens it again — it can never be closed from its
  trigger. `manual` keeps the top layer and leaves the closing to us:
  - **Escape** (on the trigger or anywhere inside) closes it and returns focus to the trigger (WCAG 2.4.3).
  - **A pointer press outside** the trigger and the popover closes it, without moving focus (the user just
    chose where focus goes).
  - **The trigger** toggles it.
- **Non-modal dialog** (WAI-ARIA APG): `role="dialog"` on the content, named by its visible title
  (`aria-labelledby`). The trigger gets `aria-expanded`, `aria-controls` and `aria-haspopup="dialog"`. On
  open, focus moves to the first focusable element inside, or to the content itself. Focus is **not**
  trapped — that's what makes it a popover and not a Modal. The content renders right after the trigger in
  the DOM, so Tab from the trigger walks into it in reading order.
- **Placement reuses ADR-009's rule**: `placement` (`top` / `bottom` / `left` / `right`, default `bottom`) is
  a preference; the content flips to the opposite side when it would clip the viewport and is clamped on the
  cross axis, 8px from the edge. Because the top layer is `position: fixed` against the viewport, the
  position is computed from the trigger's `getBoundingClientRect()` on open, resize and any scroll (capture
  phase).
- **Controlled or not**: `expanded` / `defaultExpanded` / `onExpandedChange`, the same trio as Accordion.
- **Tokens (owner's option B):** `fill.page`, `border.neutral` at `borderWidth.thin`, `radius.l`,
  `shadow.l` (it floats — ADR-005 allows it), padding `spacing.component-l` (16px), 12px between title and
  body (`spacing.component-m`), 4px from the trigger (`spacing.component-xs`). Width hugs its content up to
  a 320px `max-width` — a per-component max-width is not tokenized (root CLAUDE.md rule 3).

## Consequences

- **Positive:** no dependency, no portal, no z-index — the browser's top layer does the stacking. The
  placement code is the same rule people already know from Tooltip.
- **Positive:** fixes the dangling `Popover` references in Modal, SidePanel and Tooltip.
- **Negative:** Escape and outside-click are hand-rolled and need their own tests (a `play` test each).
- **Negative:** Tooltip's placement code and Popover's are two copies of one rule. Merge them into a shared
  helper the next time either changes.
- **Browser support:** the `popover` attribute ships in every current evergreen browser (2024+).

## Contracts affected

New: `contracts/components/Popover.json`. The overlays playbook (`.ai/maps/archetypes/overlays.md`) gets
Popover in its decision tree.
