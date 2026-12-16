---
id: date-range-picker-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, build the "dates of your stay" field for a hotel booking form: the guest picks the arrival and the
departure day. Past days can't be chosen.

# Success criteria

- [ ] Imports `DateRangePicker` from `@helixds/react`
- [ ] Provides a `label` prop (required for a11y)
- [ ] Uses one `DateRangePicker` for both days, not two DatePickers
- [ ] Blocks past days with `min` (not `minDate`)
- [ ] Uses `onChange` for value updates

# Escape hatches (partial credit)

- Uses `defaultValue` for an uncontrolled variant instead of a controlled `value`
- Adds `required`, or a `description`

# Invalid patterns (auto-fail)

- `type="date"` — the native date input can't be styled with tokens and has no range
- `minDate=` or `startDate=` — not Helix props
- `<DatePicker` used twice for arrival and departure — a span is one DateRangePicker
- `size=` — form fields have one size, no size prop

# Expected output shape

```tsx
import { useState } from 'react';
import { DateRangePicker } from '@helixds/react';
import type { DateRange } from '@helixds/react';

function StayDates() {
  const [stay, setStay] = useState<DateRange>({ start: null, end: null });

  return (
    <DateRangePicker
      label="Dates of your stay"
      min={new Date()}
      value={stay}
      onChange={setStay}
    />
  );
}
```
