---
archetype: foundation
title: Icons, symbols and text
question: "I need a symbol or a loose piece of text. Is it an Icon or a Text, and how?"
components: [Icon, Text]
boundary: [IconButton, Tooltip, Avatar, Button, PageHeader, Card, Badge]
gaps: [Illustration, Image, Logo]
---

# Archetype: Icons, symbols and text

The building blocks other components render through: `Icon` for a symbol and `Text` for a loose title or
paragraph. The family is where anything symbolic or typographic that isn't a control goes. Its contract says what it is; this playbook says where it stops.

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Is the symbol the only thing that says what something means? → add visible text or a label: an `Icon` is always supplemental. [Icon.purpose] [Icon.rationale]
2. Is it a control the user presses, with no visible text? → `IconButton` (label required), with a `Tooltip` for the hint. [IconButton.purpose] [Tooltip.purpose]
3. Is it a brand logo? → not an `Icon` (`Logo` / `Image` are gaps). [Icon.neverUseFor]
4. Is it a decorative illustration? → not an `Icon` (`Illustration` is a gap). [Icon.neverUseFor]
5. Is it a person or an entity? → `Avatar`. [Avatar.purpose]
6. Any other symbol → `Icon`, never a raw Tabler tag. [Icon.rationale]
7. Is it a page's title and description? → `PageHeader`, not `Text`. [Text.neverUseFor]
8. Is it a section title on a surface? → `Card`'s header. [Text.neverUseFor]
9. Is it a field's label, help or error? → the field's own props. [Text.neverUseFor]
10. Any other loose title or paragraph → `Text`, with the element in `as` and the size in `variant`, never a styled `<h1>` or `<p>`. [Text.rationale]

## Side by side

| | `Icon` | `IconButton` | `Avatar` | Source |
|---|---|---|---|---|
| Is | A symbol next to text | An action | Identity | [Icon.purpose] [IconButton.purpose] [Avatar.purpose] |
| Accessible name | From the text beside it | Required by the type | From `label` | [Icon.rationale] [IconButton.rationale] [Avatar.rationale] |
| Stroke | Derived from size (ADR-002 › Icons) | Through `Icon` | — | [Icon.rationale] |

## Don't use X — use Y

- Passing `stroke` to make an icon heavier or lighter → let `Icon` derive it from its size. [Icon.rationale]
- An animated icon → wrap the `Icon` in a motion component. [Icon.neverUseFor]
- A brand logo as an `Icon` → `Image` / `Logo` (gaps). [Icon.neverUseFor]
- An illustration as an `Icon` → `Illustration` (gap). [Icon.neverUseFor]
- An `Icon` alone conveying information → text or a label beside it. [Icon.purpose]
- `style={{ fontSize, fontWeight }}` on a heading or paragraph → `Text` with a `variant` (the text style). [Text.rationale]
- A smaller heading level to get a smaller text → the right `as` level and a smaller `variant`. [Text.rationale]
- `margin` on text → `Stack`'s `gap` around it. [Text.neverUseFor]

## Gaps — referenced by contracts, not in Helix

| Name | Cited by | What to use today |
|---|---|---|
| `Illustration` | `Icon` (neverUseFor) | An inline SVG or `<img>` |
| `Image` | `Icon`, `Avatar` (neverUseFor) | A plain `<img>` |
| `Logo` | `Icon`, `Avatar` (neverUseFor) | A plain `<img>` / inline SVG |

The owner decides for each one: build it, or correct the contracts that cite it.
