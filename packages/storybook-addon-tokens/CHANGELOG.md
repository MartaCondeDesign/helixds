# @helixds/storybook-addon-tokens

## 0.3.0

### Minor Changes

- [#104](https://github.com/MartaCondeDesign/helixds/pull/104) [`b35071b`](https://github.com/MartaCondeDesign/helixds/commit/b35071b3304186b2b2d775bbc9ea9750026a9eb9) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Storybook 10: the addon imports `storybook/manager-api` and `storybook/preview-api` and needs `storybook@^10` (it needed `^8.6`).

- [#79](https://github.com/MartaCondeDesign/helixds/pull/79) [`1c3ba59`](https://github.com/MartaCondeDesign/helixds/commit/1c3ba59d7b6ee39d222856279f567e6107cf5767) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - The Tokens panel reads each component's contract (`contracts/components/{Name}.json` → `tokens`) instead of its `.doc.ts`. The row shape is exported as `ComponentTokenRow`. The panel tags raw values "no token" and marks anything the CSS applies that the contract doesn't list with a NOT IN CONTRACT badge.

  **Breaking:** `ComponentDoc` no longer has `tokens`.

  **Migration:** take the rows out of `doc.tokens` in the `.doc.ts` and list them in the component contract's `tokens` (`contracts/components/{Name}.json`), each one a `ComponentTokenRow`; the panel reads them from there. Inside Helix, `pnpm verify:contract-tokens --fix` adds the rows the CSS uses.

## 0.2.1

## 0.2.0
