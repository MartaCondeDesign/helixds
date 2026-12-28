---
archetype: data-display
title: Showing data and content
question: "I have records, numbers, people or grouped content to show. Which component?"
components: [Table, List, Chart, Card, Avatar, AvatarGroup, Accordion]
boundary: [Badge, Modal, AppShell, SideNav, NavItem, Tooltip]
gaps: [Image, Logo]
---

# Archetype: Showing data and content

Everything that presents information inside the page: records, metrics, grouped content, people, content
the user opens on demand. Each component's contract says what it is on its own; this playbook puts them
side by side.

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Rows and columns of related records (members, invoices), or items with more than one attribute to compare (name, email, role)? → `Table`. [Table.purpose] [List.neverUseFor]
2. One column of related items, each with a label and maybe a description, an icon or avatar and actions (files, settings, notifications)? → `List`. [List.purpose] [List.neverUseFor]
3. A trend, a comparison or a composition of a metric? → `Chart` — with a `Table` next to it when the exact values matter. [Chart.purpose] [Chart.neverUseFor]
4. One headline number with its context? → the stat-card pattern. [pattern: stat-card]
5. The key/value details of a single record? → a description list, not a `Table`. [Table.neverUseFor]
6. Related content grouped on one surface (a widget, a settings group, a tile)? → `Card`. [Card.purpose]
7. One person or entity? → `Avatar`. Several on the same record → `AvatarGroup`. A full roster where every name matters → `Table` with an `Avatar` in the name cell when each person has more than one attribute (email, role); `List` only for names alone. [List.neverUseFor] [Avatar.purpose] [AvatarGroup.purpose] [AvatarGroup.neverUseFor]
8. Secondary content the user opens only if they need it? → `Accordion` — never for content they must see. [Accordion.purpose] [Accordion.neverUseFor]

A page that combines them (filters, KPIs, charts, a table) → the data-analytics pattern. [pattern: data-analytics]

## Side by side

| | `Table` | `List` | `Chart` | `Card` | `Avatar` / `AvatarGroup` | `Accordion` | Source |
|---|---|---|---|---|---|---|---|
| Shows | Records | Items, one per row | A metric | Grouped content | Identity | Content on demand | [Table.purpose] [List.purpose] [Chart.purpose] [Card.purpose] [Avatar.purpose] [Accordion.purpose] |
| Built on | Native `<table>` | Native `<ul>` | Token-branded engine + a data table | A flat surface | The field size scale | Native `<details>` | [Table.rationale] [List.rationale] [Chart.rationale] [Card.rationale] [Avatar.rationale] [Accordion.rationale] |
| Edges | Edge to edge | Edge to edge | — | Consumer's layout decides | 24/32/40px | — | [Table.purpose] [List.purpose] [Card.rationale] [Avatar.rationale] |
| Shadow | No | No | No | Never — it doesn't float | No | No | [Card.rationale] |

## Don't use X — use Y

- One row per `Card` in a list → `List` (or `Table` with columns), edge to edge. [Table.neverUseFor] [Card.neverUseFor] [List.neverUseFor]
- A `List` for records compared across several columns → `Table`. [List.neverUseFor]
- A `List` of links for navigation → `SideNav` / `NavItem`. [List.neverUseFor]
- A `List` to pick one or more items → `RadioGroup`, `CheckboxGroup` or `Menu`. [List.neverUseFor]
- A `Table` as a layout grid for free-form content → it's for real row/column data. [Table.neverUseFor]
- A `Card` as a dialog → `Modal`. [Card.neverUseFor]
- A `Card` as the page's structure → `AppShell`. [Card.neverUseFor]
- Exact audit values only in a `Chart` → add a `Table`. [Chart.neverUseFor]
- A donut with more than six categories → not allowed. [Chart.neverUseFor]
- Raw chart-library options → `Chart`'s own API. [Chart.neverUseFor]
- Status shown with an `Avatar` → `Badge`. [Avatar.neverUseFor]
- A brand logo or a hero image in an `Avatar` → not an `Avatar` (`Image` and `Logo` are gaps). [Avatar.neverUseFor]
- An `AvatarGroup` for one person → `Avatar`. [AvatarGroup.neverUseFor]
- Primary navigation inside an `Accordion` → `SideNav` / `NavItem`. [Accordion.neverUseFor]
- An `Accordion` around one section that's always visible → render the content directly. [Accordion.neverUseFor]

## Gaps — referenced by contracts, not in Helix

| Name | Cited by | What to use today |
|---|---|---|
| `Image` | `Avatar`, `Icon` (neverUseFor) | A plain `<img>` |
| `Logo` | `Avatar`, `Icon` (neverUseFor) | A plain `<img>` / inline SVG |

The owner decides for each one: build it, or correct the contracts that cite it.
