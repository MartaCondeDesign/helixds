---
id: spinner-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

While the search results are loading, show a small loading indicator above the list that a screen reader
announces as "Loading results". Also make the "Search" button show that it is busy while the request runs.

# Success criteria

- [ ] Imports `Spinner` from `@helixds/react`
- [ ] Gives the standalone Spinner `label="Loading results"`
- [ ] Uses `isLoading` on the `Button`, not a Spinner placed inside it

# Escape hatches (partial credit)

- Passes a `size` to the standalone Spinner (any size of Icon's scale)

# Invalid patterns (auto-fail)

- `<svg` — the loading drawing is the Spinner, never a hand-drawn SVG
- `loading=` — anti-synonym for isLoading
- `<progress` — the amount isn't known, a progress bar is the wrong shape

# Expected output shape

```tsx
import { Button, Spinner } from '@helixds/react';

export function SearchLoading({ isSearching, onSearch }: { isSearching: boolean; onSearch: () => void }) {
  return (
    <>
      {isSearching && <Spinner size={24} label="Loading results" />}
      <Button isLoading={isSearching} onClick={onSearch}>Search</Button>
    </>
  );
}
```
