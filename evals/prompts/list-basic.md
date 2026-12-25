---
id: list-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Show a project's members with Helix DS: one row per person with their avatar, their name, their email
under it, their role at the end of the row and an options button.

# Success criteria

- [ ] Imports `List` from `@helixds/react`
- [ ] Passes the rows through the `options=` prop (not `items=`, `rows=`, `data=`)
- [ ] Each option has a unique `value` and the person's name as `label`
- [ ] The email goes in `description`, the role in `labelEnd`
- [ ] Each row shows an avatar through `avatar:` (a photo's src, or an empty object for initials)
- [ ] The options button is an `IconButton` with its own `label`, passed in `actions`

# Escape hatches (partial credit)

- Sets `label` on the list ("Members") when no heading names it
- Uses a `Button` instead of an `IconButton` in actions

# Invalid patterns (auto-fail)

- `<Card` per row — List rows are edge to edge
- `<Table` for a single column of people — that's a List
- `subtitle:`, `meta:`, `secondaryText:` — the props are description and labelEnd
- `onClick` on the row — v1 rows are not clickable; the action is a button in actions

# Expected output shape

```tsx
import { IconDotsVertical } from '@tabler/icons-react';
import { IconButton, List } from '@helixds/react';

type Member = { id: string; name: string; email: string; role: string; photoUrl?: string };

function Members({ members }: { members: Member[] }) {
  return (
    <List
      label="Members"
      options={members.map(m => ({
        value: m.id,
        label: m.name,
        description: m.email,
        avatar: m.photoUrl ? { src: m.photoUrl } : {},
        labelEnd: m.role,
        actions: <IconButton icon={IconDotsVertical} label={`Options for ${m.name}`} size="s" />,
      }))}
    />
  );
}
```
