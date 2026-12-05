---
id: combobox-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Using Helix DS, build a country picker for a checkout form: the user types to find their country in a list of about
200 countries and picks one. Show an error if they try to continue without choosing.

# Success criteria

- [ ] Imports `Combobox` from `@helixds/react`
- [ ] Passes `options` as the list of choices (not `items` or `choices`)
- [ ] Provides a `label` prop (required for a11y)
- [ ] Uses `onChange` for value updates
- [ ] Uses `invalid` for the error state and `errorMessage` for its text

# Escape hatches (partial credit)

- Uses `defaultValue` for an uncontrolled variant instead of a controlled `value`
- Adds a `placeholder` or a `description`

# Invalid patterns (auto-fail)

- `items=` or `choices=` as prop names — the canonical prop is options
- `hasError=` or `isError=` — anti-synonyms for invalid
- `<Select` for a ~200-option searchable list — Select can't search; Combobox is the component for it
- `<datalist` — a native datalist can't be styled or placed; use Combobox
- `size=` — form fields have one size, no size prop

# Expected output shape

```tsx
import { useState } from 'react';
import { Combobox } from '@helixds/react';

const COUNTRIES = [
  { value: 'es', label: 'Spain' },
  { value: 'fr', label: 'France' },
  { value: 'de', label: 'Germany' },
];

function CountryPicker() {
  const [country, setCountry] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <Combobox
      label="Country"
      placeholder="Search a country…"
      options={COUNTRIES}
      value={country}
      onChange={setCountry}
      invalid={submitted && country === ''}
      errorMessage="Pick a country from the list"
    />
  );
}
```
