---
name: form-validation
category: form
components: [Input, Textarea, Select, MultiSelect, Combobox, Checkbox, CheckboxGroup, RadioGroup, Switch, Button]
when: "Any form that validates on submit: what happens to focus and announcements when the submit fails, while it runs and when it succeeds."
---

# Pattern: Form validation (failed submit, loading, success)

Every field component already links its own error (`invalid` + `errorMessage` → `aria-invalid` +
`aria-describedby`). That makes each field correct on its own, and axe goes green. It does **not** make the
form usable: a form can pass every scanner and still leave a keyboard or screen-reader user stuck in front of
the submit button, not knowing what failed (arXiv 2612.02028). This pattern is the part that lives in the page.

`pnpm a11y:flows` checks it on every story that renders a `<form>` (Pages/ and any other).

## Rules

1. **Failed submit → focus the first invalid field.** Never leave focus on the submit button. Focusing the
   field makes the screen reader read its label, its invalid state and its error (the field's own
   `aria-describedby`), and the keyboard user is already where they need to type.
   For a long form (more than ~6 fields, or errors that scroll out of view), put an error summary at the top
   instead and focus it: a list with one link per error, each link moving focus to its field.
2. **Every `aria-invalid` field has a non-empty message linked by `aria-describedby`.** Use the component's
   `errorMessage` prop: never render the message as a sibling `<p>` of your own.
   A field's message is **not** a live region (no `role="alert"`): when ten fields fail at once, ten alerts
   talk over each other. Focus (rule 1) brings each message as the person reaches its field, and RadioGroup /
   CheckboxGroup link it on every option, not only on the fieldset. One form-level message (a server error) may be
   `role="alert"`: one voice per submit (`pnpm a11y:flows` fails on more).
3. **Loading keeps focus.** Use `Button`'s `isLoading`: the button stays focusable (`aria-disabled`, not
   native `disabled`) and ignores clicks and Enter while it runs. Never set `disabled` on the submit
   button while the request runs: the browser drops focus to `<body>`.
4. **Success is announced.** When the form is replaced by a confirmation, move focus to the confirmation's
   heading (`tabIndex={-1}`), or show a `Toast` (it is an `aria-live` region) when the form stays on screen.
5. **Validate on submit, not on every keystroke.** Clear a field's error when its value changes (the
   Pages/Form story does it), don't add new ones while the person types.

## Code

```tsx
import { useRef, useState, useEffect } from 'react';
import { Input, Button } from '@helixds/react';

// After React has rendered the errors: the first field marked aria-invalid, in DOM order.
function focusFirstInvalid(form: HTMLFormElement | null) {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}

function SignupForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next = validate();
    if (Object.keys(next).length) { setErrors(next); focusFirstInvalid(formRef.current); return; }
    setLoading(true);           // Button keeps focus while it runs
    await save();
    setDone(true);
  }

  if (done) return <Confirmation />;   // its heading takes focus, see below
  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <Input label="Email" required invalid={!!errors.email} errorMessage={errors.email} />
      <Button type="submit" isLoading={loading}>Create account</Button>
    </form>
  );
}

function Confirmation() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return <h2 ref={ref} tabIndex={-1}>Account created</h2>;
}
```

## Anti-patterns

- ❌ Errors appear and focus stays on the submit button: the keyboard user has to Shift+Tab back through
  every field to find what failed.
- ❌ `<Button disabled={loading}>`: focus falls to `<body>` mid-submit. Use `isLoading`.
- ❌ A confirmation screen that appears in silence (focus on `<body>`, no live region).
- ❌ An error summary that is only text: each entry must be a link to its field.
