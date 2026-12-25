---
archetype: text-input
title: Typing text
question: "The user has to type something. Which field?"
components: [Input, Textarea, DatePicker, DateRangePicker, FileInput]
boundary: [Calendar, Select, RadioGroup, CheckboxGroup, MultiSelect, Button, Chip]
gaps: []
---

# Archetype: Typing text

Every field where the user writes free-form text. Each component's contract says what it is on its own;
this playbook puts them side by side.

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Is the answer one of a set of known options? → not free text: `Select`, `RadioGroup` or `CheckboxGroup` (form-selection archetype). [Textarea.neverUseFor]
2. Is it a file? → `FileInput` (one field with a button; a file dropped on it is chosen too). A big drop area with an upload list has no Helix component yet. [Input.neverUseFor] [Textarea.neverUseFor] [FileInput.purpose] [FileInput.neverUseFor]
3. Is it a date? → one day: `DatePicker`; a span with a start and an end: `DateRangePicker`. A time of day has no Helix component yet. [Input.neverUseFor] [DatePicker.purpose] [DateRangePicker.purpose] [DatePicker.neverUseFor]
4. One line of text (a name, an email, a search)? → `Input`. [Input.purpose]
5. Several lines (a comment, a description)? → `Textarea`. [Textarea.purpose] [Input.neverUseFor]

Several fields together → the form-field-group pattern; a search box over a list → the search-filter pattern. [pattern: form-field-group] [pattern: search-filter]
A form that validates on submit → the form-validation pattern: a failed submit focuses the first invalid field, `isLoading` keeps focus, success is announced (`pnpm a11y:flows` checks it). [pattern: form-validation]

## Side by side

| | `Input` | `Textarea` | Source |
|---|---|---|---|
| Lines | One | Several | [Input.purpose] [Textarea.purpose] |
| Height | 32px, fixed | 32px minimum, grows with `rows` | [Input.rationale] [Textarea.rationale] |
| Sizes | One, `m` — the same as every form field | One, `m` — the same as every form field | [Input.rationale] [Textarea.rationale] |
| Width | Hug or fill, never a fixed token | Hug or fill | [Input.rationale] |

## Don't use X — use Y

- Multi-line text in an `Input` → `Textarea`. [Input.neverUseFor]
- Single-line text in a `Textarea` → `Input`. [Textarea.neverUseFor]
- A date typed in an `Input` → `DatePicker`. [Input.neverUseFor]
- A from/to span as two `DatePicker`s → one `DateRangePicker`. [DatePicker.neverUseFor]
- One date in a `DateRangePicker` → `DatePicker`. [DateRangePicker.neverUseFor]
- A file path or URL typed in a `FileInput` → `Input`. [FileInput.neverUseFor]
- Choosing from options in a `Textarea` → `Select`, `RadioGroup` or `CheckboxGroup`. [Textarea.neverUseFor]
- Free-form tags typed in a `MultiSelect` → `Input`. [MultiSelect.neverUseFor]
- One field taller or shorter than the others in a form → every field is size `m`. [Input.rationale] [Textarea.rationale]
- Spacing between fields picked by eye → the form-field-spacing pattern. [pattern: form-field-spacing]

## Gaps — referenced by contracts, not in Helix

None today: `FileInput` was the only one, and it was built on 2026-12-25.
