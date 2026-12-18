# @helixds/storybook-addon-tokens

## 0.3.0

### Minor Changes

- [#79](https://github.com/MartaCondeDesign/helixds/pull/79) [`1c3ba59`](https://github.com/MartaCondeDesign/helixds/commit/1c3ba59d7b6ee39d222856279f567e6107cf5767) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - The Tokens panel reads each component's contract (`contracts/components/{Name}.json` → `tokens`) instead of its `.doc.ts`. `ComponentDoc` no longer has `tokens`; the row shape is exported as `ComponentTokenRow`. The panel tags raw values "no token" and marks anything the CSS applies that the contract doesn't list with a NOT IN CONTRACT badge.

## 0.2.1

## 0.2.0
