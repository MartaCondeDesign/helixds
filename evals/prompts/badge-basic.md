---
id: badge-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, show the status of an invoice next to its number: "Paid" in green when it's paid and
"Overdue" in red when it's late.

# Success criteria

- [ ] Imports `Badge` from `@helixds/react`
- [ ] Passes the text with `label=` (not as children)
- [ ] Paid is `variant="success"`
- [ ] Overdue is `variant="danger"` (not `variant="error"`)

# Invalid patterns (auto-fail)

- `color=` — Badge's color comes from its variant
- `variant="error"` — anti-synonym of danger

# Expected output shape

```tsx
import { Badge } from '@helixds/react';

function InvoiceStatus({ paid }: { paid: boolean }) {
  return paid
    ? <Badge variant="success" label="Paid" />
    : <Badge variant="danger" label="Overdue" />;
}
```
