---
id: stack-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, build a small contact form: the fields "Name" and "Email" one under the other, and below
them a "Cancel" and a "Send" button side by side.

# Success criteria

- [ ] Imports `Stack` from `@helixds/react`
- [ ] Stacks the fields with a `Stack` (not a `<div` with an inline `style`)
- [ ] Places the buttons side by side with `orientation="horizontal"`
- [ ] The buttons are a group, 4px apart: `gap="2xs"`
- [ ] Uses `Input` with a `label=` for each field

# Escape hatches (partial credit)

- Passes `gap="m"` explicitly on the fields' Stack (it is already the default)

# Invalid patterns (auto-fail)

- `style={{` — inline styles instead of Stack's tokens
- `direction=` — anti-synonym of orientation

# Expected output shape

```tsx
import { Stack, Input, Button } from '@helixds/react';

function ContactForm({ onCancel }: { onCancel: () => void }) {
  return (
    <form>
      <Stack gap="m">
        <Input label="Name" />
        <Input label="Email" type="email" />
        <Stack orientation="horizontal" gap="2xs">
          <Button variant="secondary" type="button" onClick={onCancel}>Cancel</Button>
          <Button variant="primary" type="submit">Send</Button>
        </Stack>
      </Stack>
    </form>
  );
}
```
