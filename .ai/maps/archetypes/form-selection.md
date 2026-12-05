---
archetype: form-selection
title: Choosing in a form
question: "The user has to pick something. Which control?"
components: [Select, MultiSelect, RadioGroup, RadioButton, CheckboxGroup, Checkbox, Switch, SegmentedControl]
boundary: [Input, Textarea, Button, Menu, Chip, ChipGroup, NavItem, IconButton]
gaps: [Combobox, Tabs, Toggle]
---

# Archetype: Choosing in a form

Every control that lets the user pick from options or turn something on and off. Each component's contract
says what it is on its own; this playbook puts them side by side.

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Does the user type the value freely? → not a selection: `Input` or `Textarea`. [Select.neverUseFor] [MultiSelect.neverUseFor]
2. Is it one setting that turns on or off and applies at once? → `Switch`. [Switch.purpose]
3. Is it one on/off choice confirmed later with a submit (accept terms, remember me)? → `Checkbox`. [Checkbox.purpose] [Switch.neverUseFor]
4. Is it switching the mode or view of what's on screen, with ≤ ~5 short options and no content panel? → `SegmentedControl`. [SegmentedControl.purpose] [SegmentedControl.neverUseFor]
5. Exactly one value from a **small** set that should all stay visible? → `RadioGroup`. [RadioGroup.purpose] [RadioGroup.rationale]
6. Exactly one value from a **longer** list? → `Select`. [Select.purpose] [RadioGroup.neverUseFor]
7. Several values from a **small** visible set? → `CheckboxGroup`. [CheckboxGroup.purpose] [MultiSelect.neverUseFor]
8. Several values from a **longer** list? → `MultiSelect`. [MultiSelect.purpose] [CheckboxGroup.rationale]
9. The list needs search? → **no Helix component yet** (`Combobox` is a gap). Today: `Select` / `MultiSelect`. [Select.neverUseFor]

`RadioButton` is the unit `RadioGroup` renders; it's only used alone when building a custom layout. [RadioButton.purpose] [RadioButton.neverUseFor]

## Side by side

| | `Switch` | `Checkbox` | `RadioGroup` | `CheckboxGroup` | `SegmentedControl` | `Select` | `MultiSelect` | Source |
|---|---|---|---|---|---|---|---|---|
| How many values | On/off | On/off | Exactly one | Zero or more | Exactly one | Exactly one | Several | [Switch.purpose] [Checkbox.purpose] [RadioGroup.purpose] [CheckboxGroup.purpose] [SegmentedControl.purpose] [Select.purpose] [MultiSelect.purpose] |
| Takes effect | Immediately | On submit | On submit | On submit | Immediately (a view) | On submit | On submit | [Switch.purpose] [Switch.neverUseFor] [SegmentedControl.purpose] [proposed] |
| Options visible | — | — | All | All | All | In a `Menu` | In a `Menu` | [Select.rationale] [MultiSelect.rationale] |
| Good for | A setting | A consent or a single flag | A small set | A small set | ≤ ~5 short modes | A longer list | A longer list | [SegmentedControl.neverUseFor] [RadioGroup.rationale] [CheckboxGroup.rationale] |
| Height | s 16px / m 20px track | 16px control | 16px control | 16px control | 24px | 32px | 32px, grows with chips | [Switch.rationale] [Checkbox.rationale] [SegmentedControl.rationale] [Select.rationale] [MultiSelect.rationale] |

## Don't use X — use Y

- Mutually exclusive choices as `Checkbox`es or `Switch`es → `RadioGroup`. [Checkbox.neverUseFor] [Switch.neverUseFor] [CheckboxGroup.neverUseFor]
- A setting applied immediately as a `Checkbox` → `Switch`. [Checkbox.neverUseFor]
- A choice that needs confirming, as a `Switch` → `Checkbox` + `Button`. [Switch.neverUseFor]
- An action triggered by a `Checkbox` → `Button`. [Checkbox.neverUseFor]
- Many options, or options that need search, in a `RadioGroup` → `Select`; in a `CheckboxGroup` → `MultiSelect`. [RadioGroup.neverUseFor] [CheckboxGroup.neverUseFor]
- A handful of options that should all stay visible, in a `MultiSelect` → `CheckboxGroup`. [MultiSelect.neverUseFor]
- A single value in a `MultiSelect` → `Select`; several values in a `Select` → `MultiSelect` or `CheckboxGroup`. [MultiSelect.neverUseFor] [Select.neverUseFor]
- Real page navigation in a `SegmentedControl` → `NavItem`. [SegmentedControl.neverUseFor]
- More than ~5 options or long labels in a `SegmentedControl` → `RadioGroup` or `Select`. [SegmentedControl.neverUseFor]
- Toggling a view with icons only (table vs. cards) → the view-toggle pattern. [pattern: view-toggle]
- Choices drawn as a `ChipGroup` → one of the controls above. [ChipGroup.neverUseFor]

## Gaps — referenced by contracts, not in Helix

| Name | Cited by | What to use today |
|---|---|---|
| `Combobox` | `Select` (neverUseFor), `Menu` (purpose) | `Select` / `MultiSelect`, no search |
| `Tabs` | `Switch`, `SideNav` (neverUseFor); `SegmentedControl` (rationale) | `SegmentedControl` for modes; `NavItem` for pages |
| `Toggle` | `Button` (neverUseFor) | `Switch` or `Checkbox` |

The owner decides for each one: build it, or correct the contracts that cite it.
