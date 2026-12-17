---
"@helixds/react": patch
---

Button and IconButton keep focus while `isLoading`: the button is `aria-disabled` (and ignores clicks and Enter) instead of natively `disabled`, which dropped focus to `<body>` mid-submit and left keyboard and screen-reader users without a place (WCAG 2.4.3). It looks the same.
