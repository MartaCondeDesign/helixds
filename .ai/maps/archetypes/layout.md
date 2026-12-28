---
archetype: layout
title: Page structure
question: "Where does each part of the page go?"
components: [AppShell, PageHeader, SideNav, TopBar, Stack]
boundary: [NavItem, Card, Button, Tabs]
gaps: []
---

# Archetype: Page structure

The pieces every screen is built from: the shell, the navigation rail, the top bar, the header of each view and the Stack that places what goes inside it
view. Each component's contract says what it is on its own; this playbook puts them side by side. They live
in code and Storybook only — not in Figma, for now (ADR-004 › Layout and Pages are not built in Figma).

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Does the page have no persistent navigation (login, marketing)? → no shell: render the content directly. [AppShell.neverUseFor]
2. The outer structure of an app page (navigation, top bar, scrolling content)? → `AppShell`, once, at the root. [AppShell.purpose] [AppShell.neverUseFor]
3. The app's main navigation? → `SideNav`, with only `NavItem`s as entries. [SideNav.purpose] [SideNav.neverUseFor]
4. Search, global actions, the current user? → `TopBar`. [TopBar.purpose]
5. The title of the view, its description and its main actions? → `PageHeader`, once per view. [PageHeader.purpose] [PageHeader.neverUseFor]
6. Switching between sections inside one page? → `Tabs` (actions-navigation archetype), not the `SideNav`. [SideNav.neverUseFor] [Tabs.purpose]
7. The title of a card or a panel? → `Card`'s own header, not a `PageHeader`. [PageHeader.neverUseFor]
8. Placing things in a column or a row inside the page (form fields, blocks, a group of buttons, a row of chips)? → `Stack`, with a `gap` from the spacing scale. [Stack.purpose]

## Side by side

| | `AppShell` | `SideNav` | `TopBar` | `PageHeader` | Source |
|---|---|---|---|---|---|
| How many | One per page, at the root | One, inside the shell | One, inside the shell | One per view | [AppShell.neverUseFor] [SideNav.purpose] [TopBar.purpose] [PageHeader.neverUseFor] |
| Holds | Nav + top bar + the one `<main>` | Brand, `NavItem`s, user footer | Search, global actions, user | Title, description, actions | [AppShell.purpose] [SideNav.purpose] [TopBar.purpose] [PageHeader.purpose] |
| Scrolls | Owns the single scroll container | Persistent | Never — fixed chrome | — | [AppShell.rationale] [TopBar.neverUseFor] |
| Size | Full height | 224px wide | 56px tall | — | [SideNav.rationale] [TopBar.rationale] |
| Landmark | The page's only `<main>` | `<nav>` | — | — | [AppShell.rationale] [SideNav.rationale] |

## Don't use X — use Y

- `display: flex; min-height: 100vh` written by hand → `AppShell`. [AppShell.purpose]
- An `AppShell` inside a section of a page that already has one → one shell, at the root. [AppShell.neverUseFor]
- The page title in the `TopBar` → `PageHeader`, inside the main content. [TopBar.neverUseFor]
- Primary navigation in the `TopBar` → `SideNav`. [TopBar.neverUseFor]
- A `Button` or a plain `<a>` among `SideNav`'s entries → `NavItem`. [SideNav.neverUseFor]
- A `<div>` with `style={{ display: 'flex', gap }}` → `Stack`. [Stack.rationale]
- A `Stack` with a fill, a border and padding → `Card`. [Stack.neverUseFor]
- A `Stack` for the outer frame of the app page → `AppShell`. [Stack.neverUseFor]
- Breadcrumbs in the `SideNav` or the `PageHeader` → neither: they're per-page wayfinding. [SideNav.neverUseFor] [PageHeader.neverUseFor]
- A `PageHeader` repeated in a list → once per view. [PageHeader.neverUseFor]
- A `Card` as the page's structure → `AppShell`. [Card.neverUseFor]
