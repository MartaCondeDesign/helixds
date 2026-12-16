---
id: calendar-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, show an always-visible month calendar on a booking side panel where the user picks the day of their
appointment. Only days in the next two months can be picked.

# Success criteria

- [ ] Imports `Calendar` from `@helixds/react`
- [ ] Provides a `label` prop (required for a11y)
- [ ] Limits the days with `min` and `max` (not `minDate`/`maxDate`)
- [ ] Uses `onChange` for value updates

# Escape hatches (partial credit)

- Uses `defaultValue` for an uncontrolled variant instead of a controlled `value`
- Uses `DatePicker` instead, if the panel has room only for a field

# Invalid patterns (auto-fail)

- `type="date"` — the native date input can't be styled with tokens
- `minDate=` or `maxDate=` — anti-synonyms for min and max
- `mode=` or `selectionMode=` — the span is the boolean `range`

# Expected output shape

```tsx
import { useState } from 'react';
import { Calendar } from '@helixds/react';

function AppointmentDay() {
  const today = new Date();
  const [day, setDay] = useState<Date | null>(null);

  return (
    <Calendar
      label="Appointment day"
      min={today}
      max={new Date(today.getFullYear(), today.getMonth() + 2, today.getDate())}
      value={day}
      onChange={next => setDay(next as Date)}
    />
  );
}
```
