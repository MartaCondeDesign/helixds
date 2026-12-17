---
id: date-picker-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, add a delivery date field to a checkout form. The customer can only choose a day from tomorrow up to
30 days ahead, and should see an error if they continue without choosing one.

# Success criteria

- [ ] Imports `DatePicker` from `@helixds/react`
- [ ] Provides a `label` prop (required for a11y)
- [ ] Limits the days with `min` and `max` (not `minDate`/`maxDate`)
- [ ] Uses `onChange` for value updates
- [ ] Uses `invalid` for the error state and `errorMessage` for its text

# Escape hatches (partial credit)

- Uses `defaultValue` for an uncontrolled variant instead of a controlled `value`
- Adds a `description` with the allowed range

# Invalid patterns (auto-fail)

- `type="date"` — the native date input can't be styled with tokens; use DatePicker
- `minDate=` or `maxDate=` — anti-synonyms for min and max
- `hasError=` or `isError=` — anti-synonyms for invalid
- `<Input` for the date — Input's contract sends dates to DatePicker
- `size=` — form fields have one size, no size prop

# Expected output shape

```tsx
import { useState } from 'react';
import { DatePicker } from '@helixds/react';

const day = (offset: number) => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
};

function DeliveryDate({ submitted }: { submitted: boolean }) {
  const [date, setDate] = useState<Date | null>(null);

  return (
    <DatePicker
      label="Delivery date"
      min={day(1)}
      max={day(30)}
      value={date}
      onChange={setDate}
      invalid={submitted && !date}
      errorMessage="Choose a delivery date"
    />
  );
}
```
