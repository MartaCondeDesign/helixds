---
id: tabs-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, build a project page with three sections — Overview, Activity and Settings — where
the user picks one at a time from a row at the top and only that section's content is shown below.

# Success criteria

- [ ] Imports `Tabs` from `@helixds/react`
- [ ] Names the row with `label=` for screen readers
- [ ] Passes the sections as `options=`, each with `value`, `label` and `panel`
- [ ] Sets the first section with `defaultValue=`

# Escape hatches (partial credit)

- Adds an `icon` to each option

# Invalid patterns (auto-fail)

- `<SegmentedControl` — it switches a mode with no associated panel
- `<NavItem` — these are sections inside one page, not routes
- `<TabList` / `<TabPanel` — Helix Tabs takes an options array, not compound children
- `onValueChange=` / `activeTab=` — not Tabs' prop names

# Expected output shape

```tsx
import { Tabs } from '@helixds/react';

function ProjectPage() {
  return (
    <Tabs
      label="Project"
      defaultValue="overview"
      options={[
        { value: 'overview', label: 'Overview', panel: <Overview /> },
        { value: 'activity', label: 'Activity', panel: <Activity /> },
        { value: 'settings', label: 'Settings', panel: <Settings /> },
      ]}
    />
  );
}
```
