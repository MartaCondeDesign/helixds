---
archetype: feedback-status
title: Feedback and status
question: "I need to tell the user something about the state of things. Which component?"
components: [Alert, Toast, Badge, Chip, ChipGroup, Spinner]
boundary: [Modal, Input, Textarea, Button, IconButton, Avatar, NavItem, MultiSelect, CheckboxGroup, RadioGroup, SegmentedControl, Tabs]
gaps: []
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
4. Is it a message about the current page or context that must stay until the condition changes or the user closes it? → `Alert`, placed in the page flow. [Alert.purpose] [Alert.neverUseFor]
5. Is it the current status of a record (active, pending, failed…) shown next to it? → `Badge`, with a label that says the status in words. [Badge.purpose] [pattern: status-row]
6. Is it a count? → `Badge`. [Badge.purpose]
7. Is it a category, tag or applied filter the user can select or remove? → `Chip`; several related ones → `ChipGroup`. [Chip.purpose] [ChipGroup.purpose]
8. Is it the page having nothing to show? → the empty-state pattern, not a lone `Badge`. [pattern: empty-state]
9. Is something loading, for an unknown time? → inside a `Button`, `IconButton` or `Input`, their `isLoading`; anywhere else a `Spinner` with a `label`. [Spinner.purpose] [Spinner.neverUseFor]

## Side by side

| | `Alert` | `Toast` | `Badge` | `Chip` / `ChipGroup` | Source |
|---|---|---|---|---|---|
| Interactive | Only its own action/close | Only its own action/close | No — a label | Yes, a real button | [Alert.rationale] [Badge.rationale] [Chip.rationale] |
| Stays on screen | Yes, until closed or the condition goes | No, auto-dismisses | Yes, part of the content | Yes | [Alert.purpose] [Toast.neverUseFor] |
| Tied to | The page or context it sits in | An event, raised from anywhere | A record or item | A filter or category | [Alert.purpose] [Toast.purpose] [Badge.purpose] [Chip.purpose] |
| Text length | A label plus an optional description | A short message | ≤ 24 characters | Short labels | [Badge.neverUseFor] [Chip.neverUseFor] |
| Meaning by color alone | Never: the label says it | — | Never: the label says it too | — | [Alert.rationale] [pattern: status-row] |

## Don't use X — use Y

- A message the user must act on, in a `Toast` → `Modal`. [Toast.neverUseFor]
- Field validation in a `Toast` → inline, next to the field. [Toast.neverUseFor]
- Something the user needs to refer back to, in a `Toast` → keep it on the page (an `Alert`, a `Badge`, a status row). [Toast.neverUseFor]
- A short-lived result of an action in an `Alert` → `Toast`. [Alert.neverUseFor]
- A decision the user must take in an `Alert` → `Modal`. [Alert.neverUseFor]
- One field's validation error in an `Alert` → the field's own inline error. [Alert.neverUseFor]
- One record's status in an `Alert` → `Badge`. [Alert.neverUseFor]
- A `Badge` as decoration with no meaning → remove it. [Badge.neverUseFor]
- A `Badge` as a navigation item → `NavItem`. [Badge.neverUseFor]
- A `Chip` as a page's main action → `Button`. [Chip.neverUseFor]
- A destructive confirmation built from `Chip`s → a `Button` pair. [Chip.neverUseFor]
- A `ChipGroup` as on/off choices → `CheckboxGroup`, `RadioGroup` or `SegmentedControl`; values picked from a list → `MultiSelect`. [ChipGroup.neverUseFor]
- Status shown with an `Avatar` → `Badge`; `Avatar` is identity, not state. [Avatar.neverUseFor]
- A `Badge` used as a navigation tab → `NavItem` for pages, `Tabs` for sections of one page. [Badge.neverUseFor]
- A `Spinner` placed inside a `Button`, `IconButton` or `Input` → their `isLoading` prop, which draws it. [Spinner.neverUseFor]
- A `Spinner` for progress you can measure → show the amount instead. [Spinner.neverUseFor]
- A hand-drawn loading SVG → `Spinner`. [Spinner.rationale]
