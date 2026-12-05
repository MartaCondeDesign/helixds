---
archetype: overlays
title: Overlays
question: "Something has to appear on top of the page. Which surface?"
components: [Modal, SidePanel, Tooltip, Menu]
boundary: [Toast, Select, MultiSelect, IconButton, Avatar, Button]
gaps: [Popover, Combobox, Dialog]
---

# Archetype: Overlays

Every surface that floats above the page. Each component's contract says what it is on its own; this
playbook puts them side by side so an agent or a designer picks one by the problem, not by habit.

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Is it feedback about something that just happened, needing no answer? → not an overlay: `Toast` (feedback-status archetype). [Toast.purpose] [Toast.neverUseFor]
2. Must the user decide or complete something before going on? → `Modal`. [Modal.purpose] [Toast.neverUseFor]
3. Is it a longer secondary task (details, a form, a filter builder) that should keep the page visible beside it? → `SidePanel`. [SidePanel.purpose] [Modal.neverUseFor]
4. Is it a choice from a list of options anchored to a trigger? → `Menu` — in a form field, through `Select` or `MultiSelect`, never on its own. [Menu.purpose] [Menu.rationale]
5. Is it a short read-only label for a control that has no visible text (an `IconButton`, an `Avatar`)? → `Tooltip`. [Tooltip.purpose]
6. Does the floating content hold links, buttons or more than a short phrase? → **no Helix component yet** (`Popover` is a gap). Today: put it inline, or in a `SidePanel` if it's a real task. [Tooltip.neverUseFor] [proposed]

## Side by side

| | `Modal` | `SidePanel` | `Tooltip` | `Menu` | Source |
|---|---|---|---|---|---|
| Blocks the page | Yes | Yes | No | No | [Modal.purpose] [SidePanel.purpose] [Tooltip.purpose] |
| Interactive content inside | Yes | Yes | Never | Options only | [Tooltip.neverUseFor] [Menu.neverUseFor] |
| Size | Centered, focused | 400px, full height, right edge | 240px max, a short phrase | 32px rows, matches the field | [SidePanel.rationale] [Tooltip.rationale] [Menu.rationale] |
| Opens on | The consumer's state | The consumer's state | Hover or keyboard focus | Its trigger | [Toast.purpose] [Tooltip.purpose] [Menu.purpose] |
| Can be missed | No | No | Yes — never the only way to learn something required | No | [Tooltip.neverUseFor] |
| Shadow | Yes, it floats (ADR-005) | Yes | Yes | Yes | [Tooltip.rationale] |

## Don't use X — use Y

- A quick decision that must interrupt the whole page, inside a `SidePanel` → `Modal`. [SidePanel.neverUseFor]
- A persistent side task in a `Modal` → `SidePanel`. [Modal.neverUseFor]
- Non-blocking supplementary info in a `Modal` or `SidePanel` → `Tooltip` if it's a short phrase; otherwise inline (`Popover` is a gap). [Modal.neverUseFor] [SidePanel.neverUseFor]
- Required information in a `Tooltip` → visible text on the page. [Tooltip.neverUseFor]
- Primary navigation in a `SidePanel` → `SideNav`. [SidePanel.neverUseFor]
- A confirmation that doesn't need to block everything → try inline UI before reaching for `Modal`. [Modal.neverUseFor]
- A `Menu` used as a generic popover for arbitrary content → it's a listbox; that content has no Helix overlay yet. [Menu.neverUseFor]

## Gaps — referenced by contracts, not in Helix

| Name | Cited by | What to use today |
|---|---|---|
| `Popover` | `Modal`, `SidePanel`, `Tooltip` (neverUseFor) | Inline content, or `SidePanel` for a real task |
| `Combobox` | `Menu` (purpose), `Select` (neverUseFor) | `Select` (no search) |
| `Dialog` | `Card` (neverUseFor) | `Modal` — same thing under Helix's name |

The owner decides for each one: build it, or correct the contracts that cite it.
