---
archetype: feedback-status
title: Feedback and status
question: "I need to tell the user something about the state of things. Which component?"
components: [Toast, Badge, Chip, ChipGroup]
boundary: [Modal, Input, Textarea, Button, Avatar, NavItem, MultiSelect, CheckboxGroup, RadioGroup, SegmentedControl]
gaps: [StatusDot, Tab]
---

# Archetype: Feedback and status

Everything that reports a result, a state or a label: a message after an action, the status of a record, a
category tag. Each component's contract says what it is on its own; this playbook puts them side by side.

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Must the user act on it before going on? → `Modal` (overlays archetype), never a `Toast`. [Toast.neverUseFor]
2. Is it a validation error on a form field? → the field's own inline error (`Input`, `Textarea`…), never a `Toast`. [Toast.neverUseFor]
3. Is it the result of something the user just did, and fine to lose after a few seconds? → `Toast`. [Toast.purpose] [Toast.neverUseFor]
4. Is it the current status of a record (active, pending, failed…) shown next to it? → `Badge`, with a label that says the status in words. [Badge.purpose] [pattern: status-row]
5. Is it a count? → `Badge`. [Badge.purpose]
6. Is it a category, tag or applied filter the user can select or remove? → `Chip`; several related ones → `ChipGroup`. [Chip.purpose] [ChipGroup.purpose]
7. Is it the page having nothing to show? → the empty-state pattern, not a lone `Badge`. [pattern: empty-state]

## Side by side

| | `Toast` | `Badge` | `Chip` / `ChipGroup` | Source |
|---|---|---|---|---|
| Interactive | Only its own action/close | No — a label | Yes, a real button | [Badge.rationale] [Chip.rationale] |
| Stays on screen | No, auto-dismisses | Yes, part of the content | Yes | [Toast.neverUseFor] |
| Tied to | An event, raised from anywhere | A record or item | A filter or category | [Toast.purpose] [Badge.purpose] [Chip.purpose] |
| Text length | A short message | ≤ 24 characters | Short labels | [Badge.neverUseFor] [Chip.neverUseFor] |
| Meaning by color alone | — | Never: the label says it too | — | [pattern: status-row] |

## Don't use X — use Y

- A message the user must act on, in a `Toast` → `Modal`. [Toast.neverUseFor]
- Field validation in a `Toast` → inline, next to the field. [Toast.neverUseFor]
- Something the user needs to refer back to, in a `Toast` → keep it on the page (a `Badge`, a status row). [Toast.neverUseFor] [proposed]
- A `Badge` as decoration with no meaning → remove it. [Badge.neverUseFor]
- A `Badge` as a navigation item → `NavItem`. [Badge.neverUseFor]
- A `Chip` as a page's main action → `Button`. [Chip.neverUseFor]
- A destructive confirmation built from `Chip`s → a `Button` pair. [Chip.neverUseFor]
- A `ChipGroup` as on/off choices → `CheckboxGroup`, `RadioGroup` or `SegmentedControl`; values picked from a list → `MultiSelect`. [ChipGroup.neverUseFor]
- Status shown with an `Avatar` → `Badge`; `Avatar` is identity, not state. [Avatar.neverUseFor]

## Gaps — referenced by contracts, not in Helix

| Name | Cited by | What to use today |
|---|---|---|
| `StatusDot` | `Avatar` (neverUseFor) | `Badge` |
| `Tab` | `Badge` (neverUseFor) | `NavItem` |

The owner decides for each one: build it, or correct the contracts that cite it.
