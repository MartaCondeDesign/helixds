# @helixds/react

## 0.3.0

### Minor Changes

- [#69](https://github.com/MartaCondeDesign/helixds/pull/69) [`e89dadf`](https://github.com/MartaCondeDesign/helixds/commit/e89dadfddd360c5af8adb19726c28c4d808b331e) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - New components: `Calendar`, `DatePicker` and `DateRangePicker`, with the `component.calendar.*` tokens.

- [#79](https://github.com/MartaCondeDesign/helixds/pull/79) [`1c3ba59`](https://github.com/MartaCondeDesign/helixds/commit/1c3ba59d7b6ee39d222856279f567e6107cf5767) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - The Tokens panel reads each component's contract (`contracts/components/{Name}.json` → `tokens`) instead of its `.doc.ts`. `ComponentDoc` no longer has `tokens`; the row shape is exported as `ComponentTokenRow`. The panel tags raw values "no token" and marks anything the CSS applies that the contract doesn't list with a NOT IN CONTRACT badge.

### Patch Changes

- [#72](https://github.com/MartaCondeDesign/helixds/pull/72) [`9d941c7`](https://github.com/MartaCondeDesign/helixds/commit/9d941c7f29f229536dd0829cfbd5039907825d04) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Button and IconButton keep focus while `isLoading`: the button is `aria-disabled` (and ignores clicks and Enter) instead of natively `disabled`, which dropped focus to `<body>` mid-submit and left keyboard and screen-reader users without a place (WCAG 2.4.3). It looks the same.

  Form fields (Input, Textarea, Select, MultiSelect, Combobox, Checkbox, CheckboxGroup, RadioGroup, RadioButton): the error message is no longer `role="alert"`. Sending a form with several errors fired one alert per field at once and screen readers talked over themselves; the message stays linked by `aria-describedby` and is read when focus reaches the field (see the form-validation pattern). RadioGroup and CheckboxGroup now link their error on every option, not only on the fieldset; Checkbox gets an `aria-describedby` prop for it.

- [#81](https://github.com/MartaCondeDesign/helixds/pull/81) [`cbaf7d6`](https://github.com/MartaCondeDesign/helixds/commit/cbaf7d61b7ecf5e46bf0a1820d26da08fe8c7d7e) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - `ComponentTokenRow` gets an optional `source` (`css` or `js`): a value set by the component's code, not its CSS (Icon's stroke).

- Updated dependencies [[`e89dadf`](https://github.com/MartaCondeDesign/helixds/commit/e89dadfddd360c5af8adb19726c28c4d808b331e)]:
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
