---
"@helixds/storybook-addon-tokens": minor
"@helixds/react": minor
---

The Tokens panel reads each component's contract (`contracts/components/{Name}.json` → `tokens`) instead of its `.doc.ts`. The row shape is exported as `ComponentTokenRow`. The panel tags raw values "no token" and marks anything the CSS applies that the contract doesn't list with a NOT IN CONTRACT badge.

**Breaking:** `ComponentDoc` no longer has `tokens`.

**Migration:** take the rows out of `doc.tokens` in the `.doc.ts` and list them in the component contract's `tokens` (`contracts/components/{Name}.json`), each one a `ComponentTokenRow`; the panel reads them from there. Inside Helix, `pnpm verify:contract-tokens --fix` adds the rows the CSS uses.
