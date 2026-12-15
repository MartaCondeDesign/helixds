---
id: popover-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, add a "Share" button to a report header. Clicking it opens a small panel next to the
button titled "Share link", with one sentence explaining who can see the report and a "Copy link"
button. The rest of the page stays usable while it's open.

# Success criteria

- [ ] Imports `Popover` from `@helixds/react`
- [ ] Gives the panel its title with `label=`
- [ ] Passes the opening control as `trigger=` (a `Button`), not as a child
- [ ] Puts the sentence and the "Copy link" button inside the panel as children (`<Button onClick`)

# Escape hatches (partial credit)

- Controls it with `expanded=` + `onExpandedChange=` instead of leaving it uncontrolled
- Sets `placement=` explicitly

# Invalid patterns (auto-fail)

- `<Modal` — the page must stay usable; a Modal blocks it
- `<Tooltip` — a tooltip holds short plain text, never a button
- `open=` / `onOpenChange=` / `title=` — not Popover's prop names

# Expected output shape

```tsx
import { Popover, Button } from '@helixds/react';

function ShareReport({ onCopy }: { onCopy: () => void }) {
  return (
    <Popover label="Share link" trigger={<Button variant="secondary">Share</Button>}>
      Anyone with the link can view this report.
      <Button onClick={onCopy}>Copy link</Button>
    </Popover>
  );
}
```
