---
id: alert-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

On the billing settings page, show a message at the top saying the last payment failed, with a short explanation,
a button to update the card, and a way for the user to close the message.

# Success criteria

- [ ] Imports `Alert` from `@helixds/react`
- [ ] Uses `variant="danger"`
- [ ] Passes the title as `label` and the explanation as `description`
- [ ] Uses `primaryActionLabel` + `onPrimaryAction` for the update-card button
- [ ] Uses `dismissible` + `onDismiss` for closing

# Escape hatches (partial credit)

- Uses `variant="warning"` instead of `danger`
- Leaves out `description` and puts everything in `label`

# Invalid patterns (auto-fail)

- `<Toast` — this message must stay on the page, a Toast disappears
- `title=` — anti-synonym for label
- `onClose=` — anti-synonym for onDismiss
- `severity=` — anti-synonym for variant
- `icon=` — Alert's icon is fixed per variant

# Expected output shape

```tsx
import { Alert } from '@helixds/react';

export function BillingAlert({ onUpdateCard, onClose }: { onUpdateCard: () => void; onClose: () => void }) {
  return (
    <Alert
      variant="danger"
      label="Payment failed"
      description="We couldn't charge your card. Update it to keep your plan."
      primaryActionLabel="Update card"
      onPrimaryAction={onUpdateCard}
      dismissible
      onDismiss={onClose}
    />
  );
}
```
