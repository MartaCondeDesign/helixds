---
archetype: actions-navigation
title: Actions and navigation
question: "The user presses something. Does it do an action or go somewhere — and with which component?"
components: [Button, IconButton, FAB, NavItem, Tabs]
boundary: [Menu, SideNav, Tooltip, Checkbox, Switch, SegmentedControl, Chip, Accordion]
gaps: []
---

# Archetype: Actions and navigation

Everything the user presses to make something happen or to move to another view. Each component's
contract says what it is on its own; this playbook puts them side by side.

**Evidence tags.** Every rule ends with where it comes from:
`[Name.neverUseFor]`, `[Name.purpose]`, `[Name.rationale]` = written in that component's approved contract ·
`[pattern: name]` = an approved `.ai/maps/patterns/` file ·
`[proposed]` = a cross-component rule no contract states yet — **needs the design-system owner's approval**
before anyone treats it as Helix's rule. `pnpm verify:archetypes` checks every tag.

## Decision tree

Ask in order; the first yes wins.

1. Does it take the user to another view of the app, from a persistent nav list? → `NavItem` (a real link), inside `SideNav`. [NavItem.purpose] [NavItem.rationale]
2. Does it switch between sections of content inside the same page, one panel at a time? → `Tabs` — not `NavItem` (pages) and not `SegmentedControl` (no panel). [Tabs.purpose] [Tabs.neverUseFor]
3. Is it a link inside body text, or plain page-to-page navigation outside the nav? → a plain `<a>`, styled separately — not a `Button`. [Button.neverUseFor] [NavItem.neverUseFor]
4. Does it keep an on/off state after it's pressed? → not an action: `Switch` or `Checkbox`. [Button.neverUseFor] [IconButton.neverUseFor] [FAB.neverUseFor]
5. Is it the single most important action of the view, and should it be reachable from anywhere while scrolling? → `FAB` — and the same action also exists in the page's flow. [FAB.purpose] [FAB.neverUseFor]
6. Is it an action with a universally recognizable icon, where space is tight (toolbar, table row, close)? → `IconButton`, with its required label; add a `Tooltip` for the visible hint. [IconButton.purpose] [IconButton.rationale] [Tooltip.purpose]
7. Anything else that does an action → `Button`. [Button.purpose]

Several actions in a row (page CTAs, toolbar, batch actions) → the action-bar pattern, 4px apart. [pattern: action-bar] [pattern: group-spacing]

## Side by side

| | `Button` | `IconButton` | `FAB` | `NavItem` | `Tabs` | Source |
|---|---|---|---|---|---|---|
| Does | An action | An action | The view's main action | Goes to another view | Shows another section of the same page | [Button.purpose] [IconButton.purpose] [FAB.purpose] [NavItem.purpose] [Tabs.purpose] |
| Element | `<button>` | `<button>` | `<button>` | `<a href>` | `role="tab"` buttons + a `tabpanel` | [NavItem.rationale] [Tabs.rationale] |
| Visible text | Yes | No — label required in code | No (shortcut) | Yes | Yes | [IconButton.rationale] [Tabs.purpose] |
| How many per view | Any, primary one at a time | Any | One at most | One per destination | ~6 tabs at most | [FAB.neverUseFor] [Tabs.neverUseFor] [proposed] |
| Floats / shadow | No | No | Yes (ADR-005) | No | No | [FAB.rationale] |
| Heights | s / m / l (ADR-004) | Same as `Button` | 48px | Nav row | 32px, fixed | [Button.rationale] [IconButton.rationale] [FAB.rationale] [Tabs.rationale] |

## Don't use X — use Y

- Saving, deleting or opening a dialog with a `NavItem` → `Button`. [NavItem.neverUseFor]
- Navigating between pages with a `Button` → `<a>`, or `NavItem` in the nav. [Button.neverUseFor]
- A `Button` or `<a>` among `SideNav`'s entries → `NavItem`. [SideNav.neverUseFor]
- An `IconButton` whose icon isn't instantly recognizable → `Button` with a text label. [IconButton.neverUseFor]
- The primary CTA of a view as an `IconButton` → a labelled `Button`. [IconButton.neverUseFor]
- A second `FAB` on the same screen → one `FAB`; the rest in the page. [FAB.neverUseFor]
- A `FAB` speed-dial with more than 3 actions → `Menu`. [FAB.neverUseFor]
- An action that only exists in the `FAB` → put it in the page's flow too. [FAB.neverUseFor]
- A page's main action as a `Chip` → `Button`. [Chip.neverUseFor]
- Primary navigation hidden in an `Accordion` → `SideNav` / `NavItem`. [Accordion.neverUseFor]
- A mode switch drawn as a row of `Button`s → `SegmentedControl`. [SegmentedControl.purpose] [proposed]
- Routing between pages with `Tabs` → `NavItem`. [Tabs.neverUseFor]
- A row of `Tabs` with no panels → `SegmentedControl`. [Tabs.neverUseFor]
- More than ~6 sections, or long labels, in `Tabs` → split the page, or a `Select`. [Tabs.neverUseFor]
- Submitting a form with a `Button` that has no explicit `type` → `type="submit"`. [Button.neverUseFor]
