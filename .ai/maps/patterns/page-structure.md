---
name: page-structure
category: layout
components: [AppShell, SideNav, NavItem, PageHeader, Tabs, Card, Input, Select, Textarea, FileInput]
when: "Building or changing any page (Pages/ stories or a product screen): its title, description, sections, section titles, tabs and text sizes."
---

# Pattern: Page structure

**Rule: every Helix page has the same structure and the same type scale. 14px is the base text size:
labels, navigation, tabs and descriptions are 14px; only titles are bigger.** Decided by the owner on
2026-12-25 while building Pages/Account Settings (`apps/storybook/stories/AccountSettings.stories.tsx`
is the reference page; Pages/Projects and Pages/Notifications follow it). Page stories share the frame in `apps/storybook/stories/_shared/page-frame.tsx` (`PageFrame`, `EmptyState`).

## Structure, top to bottom

1. **App frame.** `AppShell` with `SideNav` on the left. No `TopBar` and no global search unless the page needs one.
2. **Page header.** `PageHeader` with the page's `label` (the H1), an optional `description`, and the page's
   icon actions (notifications, help…) in `actions`, so they sit on the title's row.
3. **Tabs, when a page has sections you switch between.** On a settings page, `Tabs orientation="vertical"`
   on the left of the content.
4. **Sections are blocks.** One `Card` per section (a block), every block 16px from the next (`semantic.spacing.m`),
   on every page; a filter or view switch (search, Select, SegmentedControl) sits 16px above the block it filters.
   The page header is 24px above the first block (`semantic.spacing.l`). The section's title (an `<h2>`) and
   its description go in the Card's `header`; the fields go in the body, 16px below the header
   (`component.card.header.paddingBottom`). No dividers between sections.
5. **Fields.** At most 320px wide (a manual max-width, not a token: ADR-002), side by side in a grid when they
   fit. Related fields stack (Full name above Email), with the next field beside them (Role).
6. **Submit.** The form's primary `Button` at the end, aligned right.

## Type scale

| Text | Size | Token |
|---|---|---|
| Page title (H1, PageHeader level 1) | 24px bold | `textStyle.heading.xl.bold` (`component.pageHeader.title.*.1`) |
| Section title (H2, Card header) | 18px bold | `textStyle.heading.l.bold` (`component.card.header.fontSize`) |
| Page description (PageHeader) | 14px regular, `text.neutral.light` | `textStyle.body.m.regular` (`component.pageHeader.description.*`) |
| Section description (under the H2) | 14px regular, `text.neutral.light` | `textStyle.body.m.regular` (set by the page) |
| Field labels | 14px medium | `textStyle.body.m.medium` (`component.{input,select,textarea,fileInput}.text.label*`) |
| Navigation (NavItem) and Tabs | 14px medium | `textStyle.body.m.medium` (`component.navItem.*`, `component.tabs.*`) |
| Checkbox, Radio and Switch labels | 14px regular | `textStyle.body.m.regular` |
| Table cells | 14px regular | `textStyle.body.m.regular` (`component.table.cell.*`) |
| List rows (label, description, end text) | 14px medium / regular | `textStyle.body.m.medium` / `textStyle.body.m.regular` |

Text under 14px is for small parts only: a field's help or error line, badges, table column titles,
tooltips. A page's own text (titles, descriptions, labels, navigation) never goes under 14px.

## Don't

- Don't put section titles outside the Card or separate sections with dividers.
- Don't space blocks (Cards) or a filter and its block other than 16px.
- Don't write a page or section description at 12px (`body.s`).
- Don't add a TopBar only to hold the page's icons: they go in `PageHeader actions`.
