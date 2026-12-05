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
- [ ] Passes the sections as `options=`, each with `value` and `label`
- [ ] Holds the selected tab with `value=` + `onChange=`
- [ ] Puts the selected section's content as Tabs' children, inside `<Tabs` … `</Tabs>` (the panel slot)

# Escape hatches (partial credit)

- Adds an `icon` to each option

# Invalid patterns (auto-fail)

- `<SegmentedControl` — it switches a mode with no associated panel
- `<NavItem` — these are sections inside one page, not routes
- `<TabList` / `<TabPanel` — Helix Tabs takes an options array, not compound children
- `onValueChange=` / `activeTab=` — not Tabs' prop names
- `panel:` on an option — the panel is the `children` slot

# Expected output shape

```tsx
import { useState } from 'react';
import { Tabs } from '@helixds/react';

function ProjectPage() {
  const [tab, setTab] = useState('overview');
  return (
    <Tabs
      label="Project"
      value={tab}
      onChange={setTab}
      options={[
        { value: 'overview', label: 'Overview' },
        { value: 'activity', label: 'Activity' },
        { value: 'settings', label: 'Settings' },
      ]}
    >
      {tab === 'overview' ? <Overview /> : tab === 'activity' ? <Activity /> : <Settings />}
    </Tabs>
  );
}
```
