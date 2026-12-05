---
archetype: actions-navigation
title: Actions and navigation
question: "The user presses something. Does it do an action or go somewhere — and with which component?"
components: [Button, IconButton, FAB, NavItem]
boundary: [Menu, SideNav, Tooltip, Checkbox, Switch, SegmentedControl, Chip, Accordion]
gaps: [Toggle, Tabs]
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
2. Is it a link inside body text, or plain page-to-page navigation outside the nav? → a plain `<a>`, styled separately — not a `Button`. [Button.neverUseFor] [NavItem.neverUseFor]
3. Does it keep an on/off state after it's pressed? → not an action: `Switch` or `Checkbox` (`Toggle` is a gap). [Button.neverUseFor] [IconButton.neverUseFor]
4. Is it the single most important action of the view, and should it be reachable from anywhere while scrolling? → `FAB` — and the same action also exists in the page's flow. [FAB.purpose] [FAB.neverUseFor]
5. Is it an action with a universally recognizable icon, where space is tight (toolbar, table row, close)? → `IconButton`, with its required label; add a `Tooltip` for the visible hint. [IconButton.purpose] [IconButton.rationale] [Tooltip.purpose]
6. Anything else that does an action → `Button`. [Button.purpose]

Several actions in a row (page CTAs, toolbar, batch actions) → the action-bar pattern, 4px apart. [pattern: action-bar] [pattern: group-spacing]

## Side by side

| | `Button` | `IconButton` | `FAB` | `NavItem` | Source |
|---|---|---|---|---|---|
| Does | An action | An action | The view's main action | Goes to another view | [Button.purpose] [IconButton.purpose] [FAB.purpose] [NavItem.purpose] |
| Element | `<button>` | `<button>` | `<button>` | `<a href>` | [NavItem.rationale] |
| Visible text | Yes | No — label required in code | No (shortcut) | Yes | [IconButton.rationale] |
| How many per view | Any, primary one at a time | Any | One at most | One per destination | [FAB.neverUseFor] [proposed] |
| Floats / shadow | No | No | Yes (ADR-005) | No | [FAB.rationale] |
| Heights | s / m / l (ADR-004) | Same as `Button` | 48px | Nav row | [Button.rationale] [IconButton.rationale] [FAB.rationale] |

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
- Submitting a form with a `Button` that has no explicit `type` → `type="submit"`. [Button.neverUseFor]

## Gaps — referenced by contracts, not in Helix

| Name | Cited by | What to use today |
|---|---|---|
| `Toggle` | `Button` (neverUseFor); `IconButton`, `FAB` ("a dedicated toggle control") | `Switch` or `Checkbox` |
| `Tabs` | `SideNav`, `Switch` (neverUseFor) | `SegmentedControl` for modes; `NavItem` for pages |

The owner decides for each one: build it, or correct the contracts that cite it.
