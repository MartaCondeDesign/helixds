# ADR-026 — Tabs primitive: hand-rolled tablist, automatic activation, sliding indicator

**Date:** 2026-12-05
**Status:** Accepted
**Deciders:** Helix DS team (owner's decision 2026-12-05: build Tabs; token option A from the preview)

## Context

SideNav, Switch, Badge and SegmentedControl all sent people to `Tabs`, which didn't exist. ADR-012 drew the
line already: SegmentedControl switches modes with **no** associated panel (`radiogroup`); switching the
content of a panel inside the page is the tabs pattern. There's no native HTML tabs element, so per
[ADR-001](ADR-001-primitive-foundation.md) it needs its own ADR before it's built.

## Decision

**WAI-ARIA APG tabs, hand-rolled on buttons:**

- `role="tablist"` (named by the required `label`) → one `role="tab"` button per option, with
  `aria-selected` and `aria-controls` → one `role="tabpanel"` (the panel slot), `aria-labelledby` the
  selected tab, `tabIndex={0}` so a panel with nothing focusable can still be reached.
- **Roving tabindex**: only the selected tab is in the Tab order; Tab from it goes to the panel.
- **Automatic activation** — Arrow Left/Right move focus *and* select (wrapping), Home/End jump to the first
  and last enabled tab, disabled tabs are skipped. APG recommends automatic activation when panels show
  without delay, which is the case here (the consumer swaps the slot's content synchronously). Same keyboard model as
  SegmentedControl (ADR-012), so the two feel alike.
- **The panel is a slot** (owner 2026-12-05, superseding "one panel per option"): `children` is whatever the
  selected tab shows — the consumer swaps it from `value`. With no children Tabs is only the tab row: no
  tabpanel, no `aria-controls`. Content the user typed in survives a switch only if the consumer keeps it
  mounted (or in state) — Tabs no longer does it.
- **The indicator slides**: a `motion.span` under the selected tab with a per-instance `layoutId` and the
  shared `SPRING_SNAPPY` preset — the same technique as NavItem and SegmentedControl, inside
  `<MotionConfig reducedMotion="user">` (ADR-007).
- **API**: `options` (`{ value, label, icon?, disabled? }[]`), `value` / `defaultValue` / `onChange` —
  the same shape as SegmentedControl — plus `children`, the panel slot.
- **Tokens (owner's option A):** height `size.m` (32px), side padding `spacing.xs` (8px), tabs
  `spacing.2xs` (4px) apart (group-spacing pattern); label `text.neutral-light`, `text.neutral` when
  selected or hovered — no background on hover; indicator `fill.primary-interactive-default` at
  `borderWidth.thick` (2px); a `borderWidth.thin` `border.neutral` line under the list; label
  `body-s-medium`; 12px between the list and the panel (`spacing.component-m`).

## Consequences

- **Positive:** fixes the dangling `Tabs` references in SideNav, Switch, Badge and SegmentedControl, and the
  SegmentedControl vs Tabs line is now a choice between two real components.
- **Positive:** no new motion code — the indicator reuses NavItem's technique.
- **Negative:** roving tabindex and arrow keys are hand-rolled and need their own tests.
- **Not included yet:** vertical tabs, closable tabs, overflow scrolling for many tabs. Each one is an
  escalation to the DS (contract `governance`).

## Contracts affected

New: `contracts/components/Tabs.json`. The layout, form-selection, feedback-status and actions-navigation
playbooks get Tabs out of their gaps.
