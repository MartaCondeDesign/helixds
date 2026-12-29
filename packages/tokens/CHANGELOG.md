# @helixds/tokens

## 0.3.0

### Minor Changes

- [#69](https://github.com/MartaCondeDesign/helixds/pull/69) [`e89dadf`](https://github.com/MartaCondeDesign/helixds/commit/e89dadfddd360c5af8adb19726c28c4d808b331e) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New components: `Calendar`, `DatePicker` and `DateRangePicker`, with the `component.calendar.*` tokens.

- [#108](https://github.com/MartaCondeDesign/helixds/pull/108) [`100583d`](https://github.com/MartaCondeDesign/helixds/commit/100583db6ca7da213fcd9ba88701adead3ceb698) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `FileInput`: a form field to choose one or more files (or drop them on it), the same size as every other field. It wraps the native file input, so `accept`, `multiple`, the keyboard and form submission work as the browser does. New tokens: `component.fileInput.*`, the same aliases as `component.input`.

- [#124](https://github.com/MartaCondeDesign/helixds/pull/124) [`606bfc9`](https://github.com/MartaCondeDesign/helixds/commit/606bfc9748f22d42e142ceab47dc813d38bdc966) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Two tokens for a glass surface: `semantic.blur.glass` (16px, `--helix-blur-glass`) and `semantic.opacity.glass` (0.85, `--helix-opacity-glass`). Mix `color.fill.page` at that opacity over a backdrop blurred by that blur, only on floating layers (ADR-002 › Glass). No component uses them yet.

- [#123](https://github.com/MartaCondeDesign/helixds/pull/123) [`2fb12e7`](https://github.com/MartaCondeDesign/helixds/commit/2fb12e7e8dc41ed66f172a167cead178c4bf3763) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `Morph` effect (container transform): `<Morph expanded collapsedView expandedView />` turns one view into the other, pairing their parts by `data-helix-part` (icon with icon, text with text) so they travel with the box while the rest fades. New tokens `semantic.duration.morph` (400ms, on the new `primitive.duration.400`) and `semantic.easing.emphasized`. Rules: `.ai/maps/patterns/morph.md`.

- [#109](https://github.com/MartaCondeDesign/helixds/pull/109) [`9b72f60`](https://github.com/MartaCondeDesign/helixds/commit/9b72f60089cccd062143658ff90f83eaf9ace73a) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - **Breaking (token names, not CSS):** a dot joins every level of a semantic or primitive token's name: `color.border.neutral-light` is now `color.border.neutral.light`, `spacing.component-xs` is `spacing.component.xs`, `textStyle.body-m-regular` is `textStyle.body.m.regular`. A base value with tones beside it moves into its group's DTCG 2025.10 `$root` (`color.border.neutral`). Every CSS variable keeps its name and value.

  **Migration:** CSS needs nothing. Aliases in a DTCG file and the TypeScript constants follow the new paths: `tokens.semantic.color.border['neutral-light']` → `tokens.semantic.color.border.neutral.light`, `tokens.semantic.color.border.neutral` → `tokens.semantic.color.border.neutral.$root`.

### Patch Changes

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Card: 16px between the header and the body (`component.card.header.paddingBottom` → `semantic.spacing.component.l`), up from 8px (owner 2026-12-25).

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - PageHeader's description and Table's cells go from 12px to 14px (`component.pageHeader.description.*` and `component.table.cell.*` now alias `textStyle.body.m.regular`): 14px is Helix's base text size. The page structure and type scale are written down in `.ai/maps/patterns/page-structure.md`.

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - PageHeader's page title (level 1) is now 24px, Heading / xl / Bold (`component.pageHeader.title.fontSize.1` → `semantic.textStyle.heading.xl.bold`), down from 32px (owner 2026-12-25).

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Tabs and NavItem labels go from 12px to 14px (`component.tabs.fontSize/fontWeight` and `component.navItem.fontSize/fontWeight` now alias `textStyle.body.m.medium`), the same size as field labels: 14px is Helix's base text size.

## 0.2.1

## 0.2.0

### Minor Changes

- [#39](https://github.com/MartaCondeDesign/helixds/pull/39) [`0cdbdb3`](https://github.com/MartaCondeDesign/helixds/commit/0cdbdb3e4496002ab59797db9b098ecad7430450) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Add a violet primitive scale and three chart series outside the blues — `chart.series-7` (green), `chart.series-8` (violet), `chart.series-9` (amber) — each >=3:1 on the page in light and dark.

- [#40](https://github.com/MartaCondeDesign/helixds/pull/40) [`7d30540`](https://github.com/MartaCondeDesign/helixds/commit/7d305400620b2907419d2d54a5c8598b1b583dd6) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Add `chart.series-1-light`, `chart.series-8-light` and `chart.series-9-light`: soft backgrounds in the hues of series 1, 8 and 9, for a chart label or chip filled with its category's color (text.neutral on them >=8:1 in light and dark).

### Patch Changes

- [#33](https://github.com/MartaCondeDesign/helixds/pull/33) [`8b5273c`](https://github.com/MartaCondeDesign/helixds/commit/8b5273cc711dcc76a6ad090a84641d2ce58105e2) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - npm metadata: keywords on every package, a clearer description for `@helixds/react`, and its homepage now points to the live Storybook.
