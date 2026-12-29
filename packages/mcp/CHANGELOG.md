# @helixds/mcp

## 0.3.0

### Patch Changes

- [#102](https://github.com/MartaCondeDesign/helixds/pull/102) [`98f3fab`](https://github.com/MartaCondeDesign/helixds/commit/98f3fab67575c9ae78ea345d7437aa04f30ff224) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - The MCP server tells clients its real version (read from its package.json, it said 0.1.0). AGENTS.md: the setup step matches getting-started (one `@import "@helixds/react/globals.css"`, which already includes Tailwind and helix.css), and the lint example shows a real wrong import path (`@helix/react` → `@helixds/react`).

- Updated dependencies [[`98f3fab`](https://github.com/MartaCondeDesign/helixds/commit/98f3fab67575c9ae78ea345d7437aa04f30ff224), [`8c91402`](https://github.com/MartaCondeDesign/helixds/commit/8c9140292086aec72572d1b397ad5138c80faffc), [`9d941c7`](https://github.com/MartaCondeDesign/helixds/commit/9d941c7f29f229536dd0829cfbd5039907825d04), [`c05ac08`](https://github.com/MartaCondeDesign/helixds/commit/c05ac08bf4e8588bebd2b86ba249e7778feda739), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`e89dadf`](https://github.com/MartaCondeDesign/helixds/commit/e89dadfddd360c5af8adb19726c28c4d808b331e), [`8c91402`](https://github.com/MartaCondeDesign/helixds/commit/8c9140292086aec72572d1b397ad5138c80faffc), [`100583d`](https://github.com/MartaCondeDesign/helixds/commit/100583db6ca7da213fcd9ba88701adead3ceb698), [`606bfc9`](https://github.com/MartaCondeDesign/helixds/commit/606bfc9748f22d42e142ceab47dc813d38bdc966), [`75ddd29`](https://github.com/MartaCondeDesign/helixds/commit/75ddd291cf097091e83d7f04b0e341a9bd4efc53), [`a5a8e82`](https://github.com/MartaCondeDesign/helixds/commit/a5a8e82f4bc428254e85d06d1ac28e9695d24f81), [`cbaf7d6`](https://github.com/MartaCondeDesign/helixds/commit/cbaf7d61b7ecf5e46bf0a1820d26da08fe8c7d7e), [`dc8f13a`](https://github.com/MartaCondeDesign/helixds/commit/dc8f13adc4e250311ae363db1db320e9e833228f), [`2fb12e7`](https://github.com/MartaCondeDesign/helixds/commit/2fb12e7e8dc41ed66f172a167cead178c4bf3763), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`dc8f13a`](https://github.com/MartaCondeDesign/helixds/commit/dc8f13adc4e250311ae363db1db320e9e833228f), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`e4d6f2f`](https://github.com/MartaCondeDesign/helixds/commit/e4d6f2fc5fdb57173ff2aa5f2508c9518f4efea5), [`dc8f13a`](https://github.com/MartaCondeDesign/helixds/commit/dc8f13adc4e250311ae363db1db320e9e833228f), [`9b72f60`](https://github.com/MartaCondeDesign/helixds/commit/9b72f60089cccd062143658ff90f83eaf9ace73a), [`1c3ba59`](https://github.com/MartaCondeDesign/helixds/commit/1c3ba59d7b6ee39d222856279f567e6107cf5767)]:
  - @helixds/react@0.3.0
  - @helixds/tokens@0.3.0
  - @helixds/eslint-plugin@0.3.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`a3637e3`](https://github.com/MartaCondeDesign/helixds/commit/a3637e3de2abddf7ad7c980e234e29cde4b612a0), [`b87be36`](https://github.com/MartaCondeDesign/helixds/commit/b87be36ced84c279d17546b37c42e552d421bf76)]:
  - @helixds/react@0.2.1
  - @helixds/eslint-plugin@0.2.1
  - @helixds/tokens@0.2.1

## 0.2.0

### Minor Changes

- [#37](https://github.com/MartaCondeDesign/helixds/pull/37) [`fc34f98`](https://github.com/MartaCondeDesign/helixds/commit/fc34f987ee90cb63d5bbc915dffac3fa496c5216) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - Component dependency graph. The manifest shipped in `@helixds/react` (`dist/contracts/manifest.json`) now says, for every component, what it uses and what uses it (`dependsOn`, `dependents`), its `subcomponents` and its `impact` — every component a change to it reaches. `helix_get_contract` and `helix_get_contracts` answer with a `dependencies` block (`uses`, `usedBy`, `subcomponents`, `usedInPages`, `impact` and a note on what a change reaches).

### Patch Changes

- [#33](https://github.com/MartaCondeDesign/helixds/pull/33) [`8b5273c`](https://github.com/MartaCondeDesign/helixds/commit/8b5273cc711dcc76a6ad090a84641d2ce58105e2) Thanks [@MartaCondeDesign](https://github.com/MartaCondeDesign)! - npm metadata: keywords on every package, a clearer description for `@helixds/react`, and its homepage now points to the live Storybook.

- Updated dependencies [[`0cdbdb3`](https://github.com/MartaCondeDesign/helixds/commit/0cdbdb3e4496002ab59797db9b098ecad7430450), [`7d30540`](https://github.com/MartaCondeDesign/helixds/commit/7d305400620b2907419d2d54a5c8598b1b583dd6), [`d0e170e`](https://github.com/MartaCondeDesign/helixds/commit/d0e170ef05cb1261ba2c3400b1b89a28a435ea70), [`fc34f98`](https://github.com/MartaCondeDesign/helixds/commit/fc34f987ee90cb63d5bbc915dffac3fa496c5216), [`8b5273c`](https://github.com/MartaCondeDesign/helixds/commit/8b5273cc711dcc76a6ad090a84641d2ce58105e2), [`3c1dadf`](https://github.com/MartaCondeDesign/helixds/commit/3c1dadf7652ebe088b43b04703c4a9ac4538a4ab)]:
  - @helixds/tokens@0.2.0
  - @helixds/react@0.2.0
  - @helixds/eslint-plugin@0.2.0
