---
"@helixds/storybook-addon-tokens": minor
"@helixds/react": minor
---

The Tokens panel reads each component's contract (`contracts/components/{Name}.json` → `tokens`) instead of its `.doc.ts`. `ComponentDoc` no longer has `tokens`; the row shape is exported as `ComponentTokenRow`. The panel tags raw values "no token" and marks anything the CSS applies that the contract doesn't list with a NOT IN CONTRACT badge.
