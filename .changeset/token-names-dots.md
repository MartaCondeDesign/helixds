---
"@helixds/tokens": minor
---

**Breaking (token names, not CSS):** a dot joins every level of a semantic or primitive token's name: `color.border.neutral-light` is now `color.border.neutral.light`, `spacing.component-xs` is `spacing.component.xs`, `textStyle.body-m-regular` is `textStyle.body.m.regular`. A base value with tones beside it moves into its group's DTCG 2025.10 `$root` (`color.border.neutral`). Every CSS variable keeps its name and value.

**Migration:** CSS needs nothing. Aliases in a DTCG file and the TypeScript constants follow the new paths: `tokens.semantic.color.border['neutral-light']` → `tokens.semantic.color.border.neutral.light`, `tokens.semantic.color.border.neutral` → `tokens.semantic.color.border.neutral.$root`.
