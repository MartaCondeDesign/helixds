---
"@helixds/react": patch
---

Button and IconButton keep focus while `isLoading`: the button is `aria-disabled` (and ignores clicks and Enter) instead of natively `disabled`, which dropped focus to `<body>` mid-submit and left keyboard and screen-reader users without a place (WCAG 2.4.3). It looks the same.

Form fields (Input, Textarea, Select, MultiSelect, Combobox, Checkbox, CheckboxGroup, RadioGroup, RadioButton): the error message is no longer `role="alert"`. Sending a form with several errors fired one alert per field at once and screen readers talked over themselves; the message stays linked by `aria-describedby` and is read when focus reaches the field (see the form-validation pattern). RadioGroup and CheckboxGroup now link their error on every option, not only on the fieldset; Checkbox gets an `aria-describedby` prop for it.
