# @helixds/react

## 0.3.0

### Minor Changes

- [#98](https://github.com/MartaCondeDesign/helixds/pull/98) [`8c91402`](https://github.com/MartaCondeDesign/helixds/commit/8c9140292086aec72572d1b397ad5138c80faffc) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - **Breaking:** AvatarGroup's `max` prop is now `maxVisible`. `max` stays the latest value a user can pick (Calendar, DatePicker, DateRangePicker) (#97).

  **Migration:** rename the prop, `<AvatarGroup max={3} />` → `<AvatarGroup maxVisible={3} />`. Same meaning: how many avatars show before the `+N`.

- [#69](https://github.com/MartaCondeDesign/helixds/pull/69) [`e89dadf`](https://github.com/MartaCondeDesign/helixds/commit/e89dadfddd360c5af8adb19726c28c4d808b331e) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New components: `Calendar`, `DatePicker` and `DateRangePicker`, with the `component.calendar.*` tokens.

- [#98](https://github.com/MartaCondeDesign/helixds/pull/98) [`8c91402`](https://github.com/MartaCondeDesign/helixds/commit/8c9140292086aec72572d1b397ad5138c80faffc) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - **Breaking:** FAB's `actions` prop is now `options`, the name Menu uses for its list. `actions` stays PageHeader's slot, so one name no longer means two things (#96).

  **Migration:** rename the prop, `<FAB actions={items} />` → `<FAB options={items} />`. Each entry keeps its shape (`FABAction`).

- [#108](https://github.com/MartaCondeDesign/helixds/pull/108) [`100583d`](https://github.com/MartaCondeDesign/helixds/commit/100583db6ca7da213fcd9ba88701adead3ceb698) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `FileInput`: a form field to choose one or more files (or drop them on it), the same size as every other field. It wraps the native file input, so `accept`, `multiple`, the keyboard and form submission work as the browser does. New tokens: `component.fileInput.*`, the same aliases as `component.input`.

- [#107](https://github.com/MartaCondeDesign/helixds/pull/107) [`a5a8e82`](https://github.com/MartaCondeDesign/helixds/commit/a5a8e82f4bc428254e85d06d1ac28e9695d24f81) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `List` component: one row per option (label, description, icon or avatar, labelEnd, actions) on native `<ul>`/`<li>`, edge to edge like Table rows.

- [#122](https://github.com/MartaCondeDesign/helixds/pull/122) [`dc8f13a`](https://github.com/MartaCondeDesign/helixds/commit/dc8f13adc4e250311ae363db1db320e9e833228f) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Modal: new `variant` prop (`'primary' | 'danger'`, default `primary`). `variant="danger"` makes the primary footer button red, for a destructive decision such as deleting an account. Before, agents and apps built their own footer in the body to get a red button.

- [#123](https://github.com/MartaCondeDesign/helixds/pull/123) [`2fb12e7`](https://github.com/MartaCondeDesign/helixds/commit/2fb12e7e8dc41ed66f172a167cead178c4bf3763) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `Morph` effect (container transform): `<Morph expanded collapsedView expandedView />` turns one view into the other, pairing their parts by `data-helix-part` (icon with icon, text with text) so they travel with the box while the rest fades. New tokens `semantic.duration.morph` (400ms, on the new `primitive.duration.400`) and `semantic.easing.emphasized`. Rules: `.ai/maps/patterns/morph.md`.

- [#122](https://github.com/MartaCondeDesign/helixds/pull/122) [`dc8f13a`](https://github.com/MartaCondeDesign/helixds/commit/dc8f13adc4e250311ae363db1db320e9e833228f) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New layout component `Stack`: lays its children out in a column or a row with a gap from the semantic spacing scale (`gap="3xs"` to `"xl"`, default `m` = 16px), plus `orientation`, `align` and `wrap`. Use it instead of a `<div>` with `style={{ display: 'flex', gap }}`.

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Tabs gets `orientation` (`"horizontal"` by default, or `"vertical"`): a column of tabs to the left of the panel, with Arrow Up/Down and `aria-orientation="vertical"`. For a settings page (owner 2026-12-25).

- [#122](https://github.com/MartaCondeDesign/helixds/pull/122) [`dc8f13a`](https://github.com/MartaCondeDesign/helixds/commit/dc8f13adc4e250311ae363db1db320e9e833228f) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `Text` component: a loose title or paragraph in one of Helix's text styles. `variant` is the text style
  (`heading-xl-bold`, `body-m-regular`… the same name as its token), `as` is the element (`h1`–`h6`, `p`, `span`)
  and `color` one of the text colors. No margin: space it with `Stack`.

- [#79](https://github.com/MartaCondeDesign/helixds/pull/79) [`1c3ba59`](https://github.com/MartaCondeDesign/helixds/commit/1c3ba59d7b6ee39d222856279f567e6107cf5767) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - The Tokens panel reads each component's contract (`contracts/components/{Name}.json` → `tokens`) instead of its `.doc.ts`. The row shape is exported as `ComponentTokenRow`. The panel tags raw values "no token" and marks anything the CSS applies that the contract doesn't list with a NOT IN CONTRACT badge.

  **Breaking:** `ComponentDoc` no longer has `tokens`.

  **Migration:** take the rows out of `doc.tokens` in the `.doc.ts` and list them in the component contract's `tokens` (`contracts/components/{Name}.json`), each one a `ComponentTokenRow`; the panel reads them from there. Inside Helix, `pnpm verify:contract-tokens --fix` adds the rows the CSS uses.

### Patch Changes

- [#102](https://github.com/MartaCondeDesign/helixds/pull/102) [`98f3fab`](https://github.com/MartaCondeDesign/helixds/commit/98f3fab67575c9ae78ea345d7437aa04f30ff224) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - The MCP server tells clients its real version (read from its package.json, it said 0.1.0). AGENTS.md: the setup step matches getting-started (one `@import "@helixds/react/globals.css"`, which already includes Tailwind and helix.css), and the lint example shows a real wrong import path (`@helix/react` → `@helixds/react`).

- [#72](https://github.com/MartaCondeDesign/helixds/pull/72) [`9d941c7`](https://github.com/MartaCondeDesign/helixds/commit/9d941c7f29f229536dd0829cfbd5039907825d04) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Button and IconButton keep focus while `isLoading`: the button is `aria-disabled` (and ignores clicks and Enter) instead of natively `disabled`, which dropped focus to `<body>` mid-submit and left keyboard and screen-reader users without a place (WCAG 2.4.3). It looks the same.

  Form fields (Input, Textarea, Select, MultiSelect, Combobox, Checkbox, CheckboxGroup, RadioGroup, RadioButton): the error message is no longer `role="alert"`. Sending a form with several errors fired one alert per field at once and screen readers talked over themselves; the message stays linked by `aria-describedby` and is read when focus reaches the field (see the form-validation pattern). RadioGroup and CheckboxGroup now link their error on every option, not only on the fieldset; Checkbox gets an `aria-describedby` prop for it.

- [#121](https://github.com/MartaCondeDesign/helixds/pull/121) [`c05ac08`](https://github.com/MartaCondeDesign/helixds/commit/c05ac08bf4e8588bebd2b86ba249e7778feda739) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Calendar (and DatePicker, DateRangePicker): the selected span is painted as one band, with no hairline between days when the calendar is zoomed or scaled.

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Card: 16px between the header and the body (`component.card.header.paddingBottom` → `semantic.spacing.component.l`), up from 8px (owner 2026-12-25).

- [#116](https://github.com/MartaCondeDesign/helixds/pull/116) [`75ddd29`](https://github.com/MartaCondeDesign/helixds/commit/75ddd291cf097091e83d7f04b0e341a9bd4efc53) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - List's text goes from 12px to 14px: the label is `textStyle.body.m.medium` and the description and end text `textStyle.body.m.regular` (were `body.s.medium` and `caption.regular`). 14px is Helix's base text size.

- [#81](https://github.com/MartaCondeDesign/helixds/pull/81) [`cbaf7d6`](https://github.com/MartaCondeDesign/helixds/commit/cbaf7d61b7ecf5e46bf0a1820d26da08fe8c7d7e) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - `ComponentTokenRow` gets an optional `source` (`css` or `js`): a value set by the component's code, not its CSS (Icon's stroke).

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - PageHeader's description and Table's cells go from 12px to 14px (`component.pageHeader.description.*` and `component.table.cell.*` now alias `textStyle.body.m.regular`): 14px is Helix's base text size. The page structure and type scale are written down in `.ai/maps/patterns/page-structure.md`.

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - PageHeader's page title (level 1) is now 24px, Heading / xl / Bold (`component.pageHeader.title.fontSize.1` → `semantic.textStyle.heading.xl.bold`), down from 32px (owner 2026-12-25).

- [#110](https://github.com/MartaCondeDesign/helixds/pull/110) [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Tabs and NavItem labels go from 12px to 14px (`component.tabs.fontSize/fontWeight` and `component.navItem.fontSize/fontWeight` now alias `textStyle.body.m.medium`), the same size as field labels: 14px is Helix's base text size.

- Updated dependencies [[`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`e89dadf`](https://github.com/MartaCondeDesign/helixds/commit/e89dadfddd360c5af8adb19726c28c4d808b331e), [`100583d`](https://github.com/MartaCondeDesign/helixds/commit/100583db6ca7da213fcd9ba88701adead3ceb698), [`606bfc9`](https://github.com/MartaCondeDesign/helixds/commit/606bfc9748f22d42e142ceab47dc813d38bdc966), [`2fb12e7`](https://github.com/MartaCondeDesign/helixds/commit/2fb12e7e8dc41ed66f172a167cead178c4bf3763), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`9b72f60`](https://github.com/MartaCondeDesign/helixds/commit/9b72f60089cccd062143658ff90f83eaf9ace73a)]:
  - @helixds/tokens@0.3.0

## 0.2.1

### Patch Changes

- [#52](https://github.com/MartaCondeDesign/helixds/pull/52) [`a3637e3`](https://github.com/MartaCondeDesign/helixds/commit/a3637e3de2abddf7ad7c980e234e29cde4b612a0) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Alert: the action and close buttons no longer receive `onClick={undefined}`, which failed the build under `exactOptionalPropertyTypes`.

- [#48](https://github.com/MartaCondeDesign/helixds/pull/48) [`b87be36`](https://github.com/MartaCondeDesign/helixds/commit/b87be36ced84c279d17546b37c42e552d421bf76) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Toast no longer dismisses itself at once when the app's CSS is minified: token durations are read in ms whatever unit the CSS holds (`4s` as well as `4000ms`), which also fixes Button, Menu, Modal, SidePanel and Accordion close transitions in production builds.

- Updated dependencies []:
  - @helixds/tokens@0.2.1

## 0.2.0

### Minor Changes

- [#42](https://github.com/MartaCondeDesign/helixds/pull/42) [`d0e170e`](https://github.com/MartaCondeDesign/helixds/commit/d0e170ef05cb1261ba2c3400b1b89a28a435ea70) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `Combobox`: Select's field with a real input that filters the options as you type; the list is Helix's Menu, always below the field (Combobox's contract).

- [#37](https://github.com/MartaCondeDesign/helixds/pull/37) [`fc34f98`](https://github.com/MartaCondeDesign/helixds/commit/fc34f987ee90cb63d5bbc915dffac3fa496c5216) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Component dependency graph. The manifest shipped in `@helixds/react` (`dist/contracts/manifest.json`) now says, for every component, what it uses and what uses it (`dependsOn`, `dependents`), its `subcomponents` and its `impact` — every component a change to it reaches. `helix_get_contract` and `helix_get_contracts` answer with a `dependencies` block (`uses`, `usedBy`, `subcomponents`, `usedInPages`, `impact` and a note on what a change reaches).

- [#43](https://github.com/MartaCondeDesign/helixds/pull/43) [`3c1dadf`](https://github.com/MartaCondeDesign/helixds/commit/3c1dadf7652ebe088b43b04703c4a9ac4538a4ab) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New `Popover` and `Tabs`. Tabs' panel is a slot: pass the selected tab's content as `children` (one `tabpanel` labelled by the selected tab), or leave it out for only the tab row.

### Patch Changes

- [#33](https://github.com/MartaCondeDesign/helixds/pull/33) [`8b5273c`](https://github.com/MartaCondeDesign/helixds/commit/8b5273cc711dcc76a6ad090a84641d2ce58105e2) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - npm metadata: keywords on every package, a clearer description for `@helixds/react`, and its homepage now points to the live Storybook.

- Updated dependencies [[`0cdbdb3`](https://github.com/MartaCondeDesign/helixds/commit/0cdbdb3e4496002ab59797db9b098ecad7430450), [`7d30540`](https://github.com/MartaCondeDesign/helixds/commit/7d305400620b2907419d2d54a5c8598b1b583dd6), [`8b5273c`](https://github.com/MartaCondeDesign/helixds/commit/8b5273cc711dcc76a6ad090a84641d2ce58105e2)]:
  - @helixds/tokens@0.2.0
