---
id: file-input-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

Add a field to a job application form using Helix DS where the candidate attaches their CV as a PDF,
up to 5 MB. Show an error when the file is too big.

# Success criteria

- [ ] Imports `FileInput` from `@helixds/react`
- [ ] Uses `accept` to limit the picker to PDF files
- [ ] Provides a `label` prop (required for a11y)
- [ ] Shows the size error through `invalid` + `errorMessage`

# Escape hatches (partial credit)

- Adds a `description` prop naming the accepted type and the size limit
- Marks the field `required`

# Invalid patterns (auto-fail)

- `<input type="file"` written directly instead of the FileInput component
- An `Input` with `type="file"`
- A custom drop zone built with a `<div>` and drag events

# Expected output shape

```tsx
import { useState } from 'react';
import { FileInput } from '@helixds/react';

const MAX_BYTES = 5 * 1024 * 1024;

function CvField() {
  const [tooBig, setTooBig] = useState(false);

  return (
    <FileInput
      label="CV"
      accept=".pdf"
      required
      description="PDF, up to 5 MB."
      invalid={tooBig}
      errorMessage="The file is larger than 5 MB"
      onChange={e => setTooBig((e.target.files?.[0]?.size ?? 0) > MAX_BYTES)}
    />
  );
}
```
