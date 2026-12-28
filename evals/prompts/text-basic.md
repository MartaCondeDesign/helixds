---
id: text-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, build the top of a sign-up form with no page header: the title "Create your account" as the
page's main heading, a line under it that says "It takes less than a minute." in a lighter color, and then the
"Full name" field.

# Success criteria

- [ ] Imports `Text` from `@helixds/react`
- [ ] The title is a `Text` with `as="h1"` (the heading level is the element, not the size)
- [ ] The title uses the H1 text style, `variant="heading-xl-bold"`
- [ ] The line under it is lighter with `color="neutral-light"`
- [ ] Uses `Input` with a `label=` for the field

# Escape hatches (partial credit)

- Passes `variant="body-m-regular"` explicitly on the line (it is already the default)

# Invalid patterns (auto-fail)

- `style={{` — inline styles instead of Text's tokens
- `fontSize` — a hand-written font size instead of a text style

# Expected output shape

```tsx
import { Stack, Text, Input } from '@helixds/react';

function SignUpTop() {
  return (
    <Stack gap="m">
      <Stack gap="2xs">
        <Text as="h1" variant="heading-xl-bold">Create your account</Text>
        <Text color="neutral-light">It takes less than a minute.</Text>
      </Stack>
      <Input label="Full name" />
    </Stack>
  );
}
```
