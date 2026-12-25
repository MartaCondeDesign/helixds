---
name: components-to-figma
description: Transfer a Helix DS component from code to a native Figma component set
applyTo: []
---

# Skill: Component → Figma

## Scope

Building a native Figma COMPONENT_SET from a Helix component's code contract, using the Figma MCP
(`figma-generate-library` + `use_figma`). Does not cover: creating the code contract itself (see
`ds-component-creator`), or importing icons/tokens into Figma (see `icons-to-figma` / `tokens-to-figma`,
which are prerequisites, not part of this skill).

**Prerequisite:** `tokens-to-figma` must have run first — Figma variable collections must exist.

## Non-negotiable rules (added 2026-10-02 — every one of these was broken in a real handoff)

Input, Textarea, Chip, Badge and ChipGroup were "synced" with wrong colors, literal and negative spacing,
spacer frames and no hover/press/focus states. These rules exist so that never ships again. A component is
not done until **Phase 6's audit passes** — `pnpm verify:stable` won't show it as ✓/stable otherwise.

1. **Every state, always.** The set has a `state` VARIANT axis with every value in the contract's
   `figma.states` (default, hover, press, focus, disabled, invalid… whatever the component has). Hover,
   press and focus don't exist as props in code (they're CSS pseudo-classes) — they are **figma-only
   properties** and must be declared in the contract's `figma.properties` with `"figmaOnly": true`
   (see `contracts/component.schema.json` → `figma`). Designing only "default + disabled" is a failed sync.
   **Since 2026-10-20 `state` holds only the pseudo-class states** (hover, press, focus, open…). Props that change
   the look — `disabled`, `invalid`, `checked`, `isLoading`, `current`, `expanded` — are their own `false`/`true`
   VARIANT, named exactly like the prop (rule 10 below; ADR-004 › Figma properties = code props).
2. **Colors come from code, not from reading CSS.** Run `pnpm figma:expected <Name>` (Storybook running):
   it renders each variant × state in light AND dark and records the real computed colors. Bind each
   fill/stroke/text to the Theme variable that produces that color. Never a raw hex, never a Primitives
   variable. A CSS `color-mix(a X%, b)` has no variable: bind the fill to `b` and add a child rectangle
   named **`state-layer`** (absolute, constraints STRETCH, radius bound) filled with `a` at **layer**
   opacity X% (a paint-level opacity is lost on instances — layer opacity isn't).
3. **Spacing is always a bound variable — never a node, never negative.** Every non-zero padding,
   `itemSpacing`, `counterAxisSpacing` and corner radius is bound to a spacing/radius variable. No empty
   frame or rectangle used as a spacer. No negative `itemSpacing` to overlap parts. If code needs two
   different distances on one row (e.g. Chip: 4px gap + 2px on the icon's label side), model the extra one
   as padding on the part that owns it in code (the `chip-icon` span has the 2px → a `chip-icon` frame with
   `paddingRight` bound to `spacing/3xs`). An off-scale distance (6px, 10px…) is split into scale tokens across
   nested auto-layouts — in code first, then mirrored in Figma (Badge: 6px = root `spacing/2xs` 4px +
   `badge-content` `spacing/3xs` 2px). Never a literal, never a variable outside the scale.
4. **The border is always there** (`.ai/maps/patterns/border-always.md`). If a layer has a stroke in one
   variant it has it in all of them, same weight — states only change its color. A "no visible border"
   state binds the stroke to the fill's own variable.
5. **Show/hide parts are BOOLEANs, never VARIANTs** (`.ai/maps/patterns/show-hide-parts.md`). An optional
   part that only appears/disappears (icon, iconEnd, dismiss ×, description…) is a BOOLEAN property on the
   part's visibility, named like the code prop — that keeps the variant count down (Chip: 100 → 50). This
   only works because the component is built (in code first) so the part carries its own spacing and the
   container's paddings never change with it. If code switches a padding with the prop, fix the code first.
   A VARIANT only when the part also changes something else's color/size/state — documented in the
   contract's `figma.properties`.
6. **Lay the set out as a Propstar property table** (Phase 7) — the same output as the
   [Propstar](https://www.figma.com/community/plugin/1116018586739867857) "Create property table" command,
   showing the real COMPONENT_SET only. Expanding a boolean puts a column of instance copies next to the set,
   which reads as extra variants (cleaned off every page 2026-10-03 after it confused exactly that way) — booleans
   are shown by toggling them in the properties panel. Headers are grouped: each axis's name in bold over a bracket
   and its values, columns horizontal, rows vertical (owner 2026-12-15).
7. **Plugin-API traps that produce wrong colors silently** (all hit on 2026-10-02):
   - **Fallback color.** A bound paint still carries a plain `color`, and Figma paints *that* in some
     renders (main components edited by script showed solid black while instances looked right). Always
     build a bound paint with `color` = the variable's resolved light value, never `{r:0,g:0,b:0}`:
     `const val = v.resolveForConsumer(node).value; setBoundVariableForPaint({ type: 'SOLID', color: { r: val.r, g: val.g, b: val.b } }, 'color', v)`.
   - **Paint opacity is ignored on a bound paint** (the variable's alpha wins) — model a CSS `color-mix`
     with a `state-layer` child and LAYER opacity (rule 2), never a second fill at 16%.
   - **A shadow's `spread` only renders on a frame with `clipsContent = true`** — focus rings built from
     spread shadows need it on every variant.
   - **An absolute `state-layer` with STRETCH constraints doesn't follow the variant's own hug-resize** —
     resize it to the final variant size after text styles are applied (instances then stretch fine).
8. **Audit before recording.** Phase 6 must return `pass: true`, and its result is recorded in
   `contracts/figma-sync.json` (`audit: { pass, commit, date, counts }`) next to `syncedCommit`.
10. **Exact property parity (ADR-004 › Figma properties = code props).** Every visible code prop is a Figma property with the
   same name and the same kind of control: union → VARIANT (same values); boolean that changes the look →
   `false`/`true` VARIANT (shown as a toggle — a BOOLEAN can only toggle a layer's visibility); boolean that
   only shows/hides a part → BOOLEAN; string → TEXT (`children` stays `children`); optional string part →
   BOOLEAN `name.` + TEXT `name`; icon → BOOLEAN `name.` + INSTANCE_SWAP `name` (the helper toggle ends in ., first). **Read `.ai/maps/figma-conversion.md` first** — the
   standard (rules, variant drawing, common patterns; source `contracts/figma-conversion.json`): find the
   component's pattern there and build it like its siblings. `.ai/maps/figma-map.md` lists every prop with its
   status in Figma today — every row must be ✓. After changing a component in Figma, refresh
   `.ai/figma-props.json` (Figma MCP `list_file_components_for_code_connect`) and run `pnpm docs:figma-map`.
11. **Every Storybook story has a Figma representation (owner's rule 2026-10-21).** A story that shows a distinct
   look must be drawable from the Figma set — Avatar's "With image" story slipped through with no Figma
   counterpart until `withImage` was added. `figma-map.md`'s **Stories → Figma** block lists each story of
   `apps/storybook/stories/{Components,Layout}/{Name}.stories.tsx`: ✓ when the contract's `figma.stories` maps it,
   ✗ otherwise — and a ✗ keeps the component from ✓ synced (`figma-drift`). **When building or changing a
   component, show the owner every ✗ story and ask how to represent it**, proposing one of:
   `"WithImage": "withImage=true"` (the properties/values that draw it — names must be Figma properties of the set),
   `"Default": "default"` (every property at its default), `"Sizes": "layout"` (a showcase that only arranges existing variants), or
   `{ "figma": null, "reason": "…", "approved": "date" }` (behaviour only — a controlled demo — or not drawn on purpose). A keyboard story is
   never `null`: focus is drawn, so it maps to `state=focus` (owner's decision 2026-10-21). Never fill `figma.stories` without the owner's answer: it's a contract edit.
9. **Page and doc frame.** Each component has its own page, placed at its **alphabetical** position — core
   components A→Z after `Icons` — the same order as Storybook's sidebar (ADR-004 › Alphabetical order). **Storybook's
   Layout components and Pages are not built in Figma for now** (rule 11b, owner decision 2026-10-21): don't
   create, rebuild or audit AppShell, PageHeader, SideNav, TopBar or any page story there. On the page, everything
   sits in **one doc card** (owner's layout, 2026-10-22 — Phase 7b): a white rounded frame named like the component
   with the title, the description, a divider edge to edge and below it the `❖` table(s).

## Fast path: the whole set in ONE call (`pnpm figma:build`, 2026-12-16)

AI Speed showed where a build's time goes: ~43 s of agent time per Figma call, 20 to 150 calls per component, and a
session with 3+ API errors taking 35 min instead of 11. The builder writes the whole set in one `use_figma` call, from
code, with every rule below built in. Use it for every **new** set; the manual phases further down are the reference
for what it does, and the way to change an existing set in place.

1. `pnpm helix brief <Name>` — one read instead of ~10: contract, its tokens resolved, patterns, family rules, the code →
   Figma table, status, files. (It counts as reading the contract for the contract hook.)
2. The component needs a spec in `scripts/figma/expected-styles.ts` (axes, states, the story, the parts). Start it with
   `pnpm figma:spec <Name>`: it writes the axes from the component's Figma VARIANTs, so none is forgotten (a missing axis
   leaves the builder nothing to draw: Avatar's `src.`, 2026-12-18), and `pnpm figma:spec --check` (pre-commit) keeps them in step. Give it
   `blueprintArgs` that render **every optional part** (`icon`, `iconEnd`, `errorMessage`…), or its BOOLEAN /
   INSTANCE_SWAP properties have no layer to toggle.
3. Storybook running: `pnpm figma:expected <Name>` (the audit's input) and `pnpm figma:blueprint <Name>` (the builder's:
   each variant's layers, auto layout, bound tokens, text styles, icons, and every layer's light/dark colors).
4. `pnpm figma:build <Name> --out /tmp/<Name>.js` prints the plan first: variants, properties and the layer each one
   toggles, the Propstar rows × columns, **gaps** it can't close and colors where two tokens share a value (it says which it
   picked). Then it **rehearses**: the same script, audit included, on a fake Figma with Helix's real tokens, and prints what
   the audit finds. Close the gaps and the findings in code or in the spec and re-run steps 3–4 until it says
   `✓ rehearsal`: a gap fixed before the call costs nothing.
5. Write `.ai/figma-batch.json` (Phase 0, "ask once") with the plan, then pass the file as `use_figma`'s code — **one call**.
   When it doesn't fit in 50 000 characters it writes `<Name>-1.js`, `<Name>-2.js`… and says what each does: run them in
   order, one at a time. A part that ran can run again (it skips the variants already there), and the last one refuses to
   combine while a variant is missing.
   It makes the page at its alphabetical place, every variant, ONE `combineAsVariants`, the properties wired in every
   variant, the Propstar table and the doc card. It refuses a page that already has the set (a rebuild deletes the
   instances other components hold — that's a decision for the owner, not a side effect).
6. **The Phase 6 audit is already in it**: the last call returns `audit` (or the audit is its own call, when it doesn't fit),
   with every failure at once, the same one in many variants on one line. Fix them all in **one** script, together with the
   `todo` list (a missing variable, an icon not on the Icons page…), then audit again with
   `pnpm figma:build <Name> --audit --out /tmp/<Name>-audit.js`. Never fix one failure per call.

**Other Helix components inside the set** (Calendar's IconButtons, Alert's action) are instances of their own set, with the
variant, texts and icon code gives them, read from React. They must be in Figma first: the plan says which aren't. They're
exposed when the contract's `figma.childProps` names the component. A component that only wraps content (Popover around a
Calendar) can't be an instance holding it: its layers are drawn and the plan says so. A part not named after its prop
(Alert's `dismissible` shows `alert-close`) goes in the spec's `layerFor`. A `<table>` is drawn as rows and cells.

`--as "<Name> (prueba)"` builds the same set under another page and set name, beside the real one, which it never touches:
the way to try a change to the builder on the real file. The script is minified and whatever repeats is sent once (the agent
writes every character of it, so a smaller script is also a faster one): Input fits in one call, Button in two, plus
their audit. First real run, Switch, 2026-12-16: 16 variants, 4 properties, table and
card in one call with no errors. It found two blueprint bugs the fake couldn't: a thumb measured mid-transition (the
blueprint now turns motion off) and a `border-radius: 50%` with no token (now reported as a gap). Instances, parts and the
audit inside the script have only run on the fake Figma so far (2026-12-17).

**List sets** (a list-count VARIANT, `options` = 2…7: List, Menu, SegmentedControl, RadioGroup, CheckboxGroup) are built
too (2026-12-25). The spec has no `options` axis: code is measured once, with the story's rows, and every count is drawn from
that tree. The rows (the repeated siblings code renders, `list-item`, `list-item 2`…) become instances of the item component
the contract's `figma.childProps.options` names (ListItem, MenuItem, SegmentedControlItem); each row takes the texts, the
parts it shows (`description.`, `avatar.`…) and its state from the row code measured at that place (aria-checked → `checked`,
disabled → `state=disabled`), and rows past the measured ones are at the item's defaults. Every row rests at state=default
(itemsAtRest). When code's last row loses its border (`:last-child`, List), the last instance has no strokes and is named
`{row} (last)`. The item must be in Figma first; its properties come from `.ai/figma-props.json`. The audit checks the rows'
own layers on the item's set, not on the list's. The blueprint reads a border on one side only (`strokeBottomWeight`).

What it doesn't do yet — build those parts by hand, with the phases below: an item component that has no code of its own
and isn't in Figma yet (build ListItem by hand before a new List), `figma.sameLook`, chart constraints. A drawing that isn't a Tabler icon (an inline `<svg>` such as Spinner's) is drawn from
its own paths with `figma.createNodeFromSvg`, its vectors bound to the color variable and given the Icon stroke rule
(2026-12-17). A loading state uses the Spinner component: in Figma, an instance of the Spinner set named `spinner`. `pnpm test:figma-build` runs the generated script for every
blueprint against the fake Figma (`scripts/figma/fake-figma.ts`), which throws on the errors in "Common API errors" below, and
fails on any audit finding that isn't in its `KNOWN` list.

If the browser is missing (`Executable doesn't exist`), `CHROMIUM_PATH=<an installed Chromium>` uses that one in steps 3 and 4.

### What the builder can draw today, per component (`pnpm figma:rehearse`)

**Goal: any component in Figma in under 5 minutes (owner 2026-12-25).** Each row has its time today
(`scripts/figma/estimate.ts`): a ready component is its calls × the agent's seconds per Figma call, from the builds
recorded in `quality/agent-speed.json`; one with gaps costs what a build by hand costs (their median), until its gaps are
fixed. The gaps come grouped by **kind** (spec, blueprint, child, item, axis, part, token, layout), and each kind has one
fix that works for every component: fix the kind, not the component. `pnpm figma:rehearse --only <Name>` prints the
verdict and the fixes; `pnpm figma:build` prints it before the script.

Read this row **before** building a component. `⚠ gaps` means the builder will leave something undone or the audit will
fail: fix the builder or the spec first, with no Figma open (Combobox, 2026-12-17: 11 of its 19 minutes went to teaching the
builder a bordered field and an open Menu in the middle of the build). `pnpm figma:rehearse --blueprint` (Storybook
running) re-measures every component and rewrites this table; `--only <Name>` for one. Pre-commit checks it's current.

<!--helix:builder-coverage-->
_Generated by `pnpm figma:rehearse`. Do not edit by hand. 13 ready · 18 with gaps · 1 fail · 0 without blueprint · 7 without spec._

| Component | Builder | Variants · calls | Time (goal 5 min) | What to fix before building |
|---|---|---|---|---|
| Accordion | ✓ ready | 6 · 1 | ✓ ≈ 1 min |  |
| Alert | ⚠ gaps | 5 · 1 | ✗ ≈ 15 min (token) | audit layout: alert-label fontSize: Figma none ≠ code 12 (primitive.fontSize.s) (5 variants, e.g. variant=neutral)<br>audit layout: alert-label lineHeight: Figma none ≠ code 18 (primitive.lineHeight.normal) (5 variants, e.g. variant=neutral)<br>audit layout: alert-label fontWeight: Figma 400 ≠ code 700 (primitive.fontWeight.bold) (5 variants, e.g. variant=neutral)<br>… 2 more (.ai/maps/figma-builder-coverage.json) |
| Avatar | ⚠ gaps | 6 · 1 | ✗ ≈ 15 min (token, layout) | audit spacers: avatar-image: empty FRAME used as spacing — use padding/gap bound to a spacing variable (3 variants, e.g. size=m, src.=true)<br>audit layout: avatar-initials lineHeight: Figma 18 ≠ code 12 (primitive.lineHeight.normal) (2 variants, e.g. size=s, src.=false)<br>audit layout: avatar-initials lineHeight: Figma 21 ≠ code 14 (primitive.lineHeight.normal) (size=l, src.=false) |
| AvatarGroup | ⚠ gaps | 0 · 0 | ✗ ≈ 15 min (axis, part) | gap: the blueprint has no avatars — add the axis to the spec in scripts/figma/expected-styles.ts<br>gap: no variant to build<br>gap: TEXT max: no layer avatar-group-max in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's … |
| Badge | ✓ ready | 10 · 1 | ✓ ≈ 1 min |  |
| Button | ✓ ready | 144 · 3 | ✓ ≈ 3 min |  |
| Calendar | ✓ ready | 6 · 2 | ✓ ≈ 2 min |  |
| Card | ⚠ gaps | 2 · 1 | ✗ ≈ 15 min (part) | gap: TEXT children: no layer card-label in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's m…<br>gap: BOOLEAN showHeader: no layer card-show-header in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts…<br>gap: TEXT headerText: no layer card-header-text in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) s…<br>… 1 more (.ai/maps/figma-builder-coverage.json) |
| Chart | · no spec |  | ✗ ≈ 15 min (spec) | add a spec in scripts/figma/expected-styles.ts |
| Checkbox | ⚠ gaps | 21 · 2 | ✗ ≈ 15 min (part) | audit parity: checkbox-description: layer missing (18 variants, e.g. checked=false, disabled=false, invalid=true, indeterminate=false, stat…<br>audit layout: checkbox-description: layer missing (9 variants, e.g. checked=false, disabled=false, invalid=true, indeterminate=false, state… |
| CheckboxGroup | ⚠ gaps | 36 · 2 | ✗ ≈ 15 min (part) | gap: TEXT label: no layer checkbox-group-label in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so… |
| Chip | ✓ ready | 50 · 2 | ✓ ≈ 2 min |  |
| ChipGroup | · no spec |  | ✗ ≈ 15 min (spec) | add a spec in scripts/figma/expected-styles.ts |
| Combobox | ✓ ready | 36 · 2 | ✓ ≈ 2 min |  |
| DatePicker | · no spec |  | ✗ ≈ 15 min (spec) | add a spec in scripts/figma/expected-styles.ts |
| DateRangePicker | · no spec |  | ✗ ≈ 15 min (spec) | add a spec in scripts/figma/expected-styles.ts |
| FAB | ⚠ gaps | 0 · 0 | ✗ ≈ 15 min (item, part) | gap: options: a list-count axis with no item component — name it in the contract's figma.childProps.options<br>gap: no variant to build<br>gap: INSTANCE_SWAP icon: no layer fab-icon in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it'… |
| FileInput | ✓ ready | 28 · 2 | ✓ ≈ 2 min |  |
| Icon | · no spec |  | ✗ ≈ 15 min (spec) | add a spec in scripts/figma/expected-styles.ts |
| IconButton | ⚠ gaps | 72 · 2 | ✗ ≈ 15 min (part) | gap: INSTANCE_SWAP icon: no layer icon-button-icon in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts… |
| Input | ⚠ gaps | 32 · 2 | ✗ ≈ 15 min (part, layout, other) | gap: TEXT value: no layer input-value in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's mea…<br>gap: TEXT placeholder: no layer input-placeholder in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts)…<br>gap: BOOLEAN icon.: no layer input-icon in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's m…<br>… 9 more (.ai/maps/figma-builder-coverage.json) |
| List | ✓ ready | 6 · 1 | ✓ ≈ 1 min |  |
| Menu | ✓ ready | 12 · 1 | ✓ ≈ 1 min |  |
| Modal | ⚠ gaps | 1 · 1 | ✗ ≈ 15 min (part, token, layout) | gap: BOOLEAN showCloseButton: no layer modal-show-close-button in the blueprint — render that part in the spec's args (scripts/figma/expect…<br>gap: BOOLEAN primaryActionLabel: no layer modal-primary-action-label in the blueprint — render that part in the spec's args (scripts/figma/…<br>gap: BOOLEAN secondaryActionLabel: no layer modal-secondary-action-label in the blueprint — render that part in the spec's args (scripts/fi…<br>… 11 more (.ai/maps/figma-builder-coverage.json) |
| MultiSelect | ⚠ gaps | 36 · 2 | ✗ ≈ 15 min (token) | audit spacing: multi-select-field: paddingLeft = 3 is a literal — bind a spacing variable (36 variants, e.g. value=empty, invalid=false, di…<br>audit spacing: multi-select-field: paddingRight = 40 is a literal — bind a spacing variable (36 variants, e.g. value=empty, invalid=false, …<br>audit spacing: multi-select-field: paddingTop = 3 is a literal — bind a spacing variable (36 variants, e.g. value=empty, invalid=false, dis…<br>… 2 more (.ai/maps/figma-builder-coverage.json) |
| NavItem | ✓ ready | 6 · 1 | ✓ ≈ 1 min |  |
| Popover | ⚠ gaps | 4 · 1 | ✗ ≈ 15 min (part, layout) | gap: INSTANCE_SWAP trigger: no layer popover-trigger in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.…<br>audit parity: popover-body-text: layer missing (8 variants, e.g. placement=top, expanded=true)<br>audit layout: popover-content: outside its parent placement=bottom, expanded=true (x 199, width 100 in 100) — anchor it to its side (constr…<br>… 4 more (.ai/maps/figma-builder-coverage.json) |
| RadioButton | ⚠ gaps | 14 · 2 | ✗ ≈ 15 min (part, token) | gap: TEXT label: no layer radio-button-label in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so i…<br>gap: BOOLEAN description.: no layer radio-button-description in the blueprint — render that part in the spec's args (scripts/figma/expected…<br>gap: TEXT description: no layer radio-button-description in the blueprint — render that part in the spec's args (scripts/figma/expected-sty…<br>… 8 more (.ai/maps/figma-builder-coverage.json) |
| RadioGroup | ⚠ gaps | 36 · 2 | ✗ ≈ 15 min (part) | gap: TEXT label: no layer radio-group-label in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it…<br>gap: BOOLEAN description.: no layer radio-group-description in the blueprint — render that part in the spec's args (scripts/figma/expected-…<br>gap: TEXT description: no layer radio-group-description in the blueprint — render that part in the spec's args (scripts/figma/expected-styl…<br>… 6 more (.ai/maps/figma-builder-coverage.json) |
| SegmentedControl | ✓ ready | 12 · 1 | ✓ ≈ 1 min |  |
| Select | ⚠ gaps | 36 · 2 | ✗ ≈ 15 min (part) | gap: TEXT value: no layer select-value in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's me…<br>gap: TEXT placeholder: no layer select-placeholder in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts… |
| SidePanel | ⚠ gaps | 2 · 1 | ✗ ≈ 15 min (token, layout) | audit spacing: side-panel-header: paddingLeft = 24 is a literal — bind a spacing variable (2 variants, e.g. placement=right)<br>audit spacing: side-panel-header: paddingRight = 72 is a literal — bind a spacing variable (2 variants, e.g. placement=right)<br>audit layout: side-panel-close: outside its parent placement=bottom (x 1164, width 100 in 1280) — anchor it to its side (constraints) (plac…<br>… 2 more (.ai/maps/figma-builder-coverage.json) |
| Spinner | ✓ ready | 10 · 1 | ✓ ≈ 1 min |  |
| Switch | ✓ ready | 16 · 1 | ✓ ≈ 1 min |  |
| Table | · no spec |  | ✗ ≈ 15 min (spec) | add a spec in scripts/figma/expected-styles.ts |
| Tabs | · no spec |  | ✗ ≈ 15 min (spec) | add a spec in scripts/figma/expected-styles.ts |
| Textarea | ⚠ gaps | 112 · 2 | ✗ ≈ 15 min (part, layout) | gap: TEXT value: no layer textarea-value in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.ts) so it's …<br>gap: TEXT placeholder: no layer textarea-placeholder in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.…<br>gap: BOOLEAN showCount: no layer textarea-show-count in the blueprint — render that part in the spec's args (scripts/figma/expected-styles.…<br>… 2 more (.ai/maps/figma-builder-coverage.json) |
| Toast | ⚠ gaps | 5 · 1 | ✗ ≈ 15 min (token) | audit layout: toast-title fontSize: Figma none ≠ code 12 (primitive.fontSize.s) (5 variants, e.g. variant=neutral)<br>audit layout: toast-title lineHeight: Figma none ≠ code 18 (primitive.lineHeight.normal) (5 variants, e.g. variant=neutral)<br>audit layout: toast-title fontWeight: Figma 400 ≠ code 700 (primitive.fontWeight.bold) (5 variants, e.g. variant=neutral)<br>… 2 more (.ai/maps/figma-builder-coverage.json) |
| Tooltip | ✗ fails |  | ✗ ≈ 15 min | in set_layoutSizingHorizontal: HUG can only be set on auto-layout frames and text nodes |
<!--/helix:builder-coverage-->

## Files to read BEFORE starting (mandatory, in this order)

| File | What it gives you |
|------|-------------------|
| `.ai/maps/figma-map.md` | **Read first.** Generated (`pnpm docs:figma-map`) per-component table of every prop → Figma property type, name and values, plus the anatomy layer names from `data-helix-part`. It applies this skill's taxonomy and exceptions — if it ever disagrees with this skill, the skill wins and the generator (`scripts/docs-figma-map.ts`) needs fixing. |
| `contracts/components/{Name}.json` | Canonical props, anatomy, states, token policy |
| `packages/core/src/components/{Name}/{Name}.types.ts` | Exact TypeScript types — prop names + value unions |
| `packages/core/src/components/{Name}/{Name}.tsx` | `data-helix-part` anatomy, state attributes |
| `packages/core/src/components/{Name}/{Name}.doc.ts` | Variants list, sizes list, human descriptions |
| `.ai/maps/prop-map.md` | Canonical prop names — anti-synonyms are INVALID |
| `packages/tokens/dist/helix.css` | CSS var names to match Figma variable names |

**Never derive prop names from Figma output or visual guesses.** Always from `.types.ts` + `prop-map.md`.

## Prop taxonomy

Classify every prop from the files above by its code shape, then convert using the general rule below.
Prop *names* are canonical vocabulary (`.ai/maps/prop-map.md`) — this taxonomy is about prop *shape*,
which only matters here, for the Figma conversion.

### Step 1 — code shape

| Prop shape       | TypeScript pattern                                          | Examples                                      |
|-------------------|---------------------------------------------------------------|-------------------------------------------------|
| Boolean           | `prop?: boolean`                                               | `loading`, `disabled`, `fullWidth`, `required`  |
| Variant / enum    | `prop?: 'a' \| 'b' \| 'c'` (union type)                         | `variant`, `size`                               |
| Text / string     | `prop?: string`, or `children?: React.ReactNode` (label-only)  | `label`, `placeholder`, `children`              |
| Icon reference    | `prop?: TablerIcon` — component reference, never a pre-instantiated element or string | `icon`, `iconEnd` |
| Event handler     | `prop?: (event) => void`                                       | `onClick`, `onChange`, `onFocus`, `onBlur`, `onDismiss` |
| Nested content    | `children?: React.ReactNode` holding another component         | e.g. a `Card`'s body                            |

### Step 2 — code shape → Figma property type

Figma component properties come in exactly 4 types: `BOOLEAN`, `TEXT`, `INSTANCE_SWAP`, `VARIANT`.

### General rule

| Code prop shape | Figma property type | Examples |
|--------------------|-------------|---------|
| Boolean (simple show/hide, no visual variant) | `BOOLEAN` | `loading`, `fullWidth` |
| Variant/enum (union type, multiple selectable values) | `VARIANT` | `variant`, `size` |
| Text / label | `TEXT` | `children` (label-only), `placeholder` |
| Icon component reference | `BOOLEAN` (is it shown) **+** `INSTANCE_SWAP` (which icon), both bound to the same layer — see "Icon slots need BOTH..." below | `icon`, `iconEnd` |
| `children` nesting another component / arbitrary content | *not a component property* — a nested anatomy layer built in Phase 2, not `addComponentProperty` (don't call this a "slot property" — "slot" already means *icon slot* throughout this skill) | e.g. a `Card`'s body |

### Exceptions to the general rule

| Prop | Code type | Figma property type | Why |
|------|-----------|---------------------|-----|
| `disabled` (and every boolean that changes the look: `invalid`, `checked`, `isLoading`, `current`, `expanded`…) | `boolean` | its own `false`/`true` VARIANT, same name (`disabled=true`) — shown as a toggle | BOOLEAN can't express a color/opacity change. Not folded into `state` any more (2026-10-20, rule 10) |
| `icon` / `iconEnd` | icon component reference | falls back to `BOOLEAN`-only if the icon library isn't imported into Figma yet (no `INSTANCE_SWAP` without real icon components to reference) | see "Icon discovery flow" and "Icon slots need BOTH..." below |
| `onClick`, `onChange`, `onDismiss` | event handler | *(no Figma property — skipped)* | JS-only behavior, nothing to represent visually |
| `required` (when no asterisk rendered) | `boolean` | *(no Figma property — skipped)* | No visual difference in the anatomy |

**Disabled variants** (owner's decision 2026-10-20, `.ai/maps/patterns/disabled-state.md`): with `disabled=true`
draw only `state=default` and `invalid=false` — a disabled control has no hover, focus or validation — and bind
every text layer (label, description, required `*`, legend) to `text/disabled`. Combinations code can't render
(e.g. Checkbox `checked` + `indeterminate`) aren't drawn either; list what's left in the contract's
`figma.variantCombinations`, and skip the rest in `scripts/figma/expected-styles.ts` (`skip`).

**Focus ring:** in every `state=focus` (and `state=open` with the ring) variant, **Clip Content is off on every
frame around the ring layer** (the variant and its frames up to the ring) or they cut the ring, and **on on the
ring layer itself** — Figma only renders a drop shadow's spread on a clipping frame. Set `clipsContent` explicitly;
`figma.createAutoLayout` / detaching leave it unpredictable. The audit's `clip` check fails otherwise.

**Property order:** Figma's properties follow the code's prop order (as Storybook's Controls show them) — the
variants in code order with `state` last, then the rest in code order (Figma always lists variants first). Use
`scripts/figma/reorder-props.js` to fix an existing set; `figma-map.md`'s Property order line must be ✓.

**Naming rule:** prop name in Figma = prop name in code. Lowercase. No capitalization changes.
- `variant=primary` not `Variant=Primary`
- `size=xs` not `Size=XS`

## Anatomy rule

Every layer in the Figma component must correspond to a `data-helix-part` attribute in the implementation.
Read `{Name}.tsx` and list all `data-helix-part="*"` values — these are your layer names.

Example for Button:
```
spinner           ← a Spinner instance, visible only when isLoading=true
button-icon       ← visible only when icon prop is set
button-label      ← always visible (TEXT layer)
button-icon-end   ← visible only when iconEnd prop is set
```

## Process

### Phase 0 — Gap analysis

**Ask once, then run (owner 2026-12-15).** Before the first Figma script that adds, renames or deletes a property,
combines variants or renames one, write the whole plan to `.ai/figma-batch.json` and stop for that one approval:
`{ "components": ["Input", "Select"], "changes": "Input: hideLabel VARIANT → BOOLEAN label. …", "expiresAt": "<now + 4h>" }`.
The owner gate shows it to the owner once; after that, `claude-figma-props-hook.mjs` lets every Figma script on those
components run without asking until `expiresAt`. Never ask per script, and never touch a component outside the plan
(it asks again). Send the scripts one at a time, not in parallel: a parallel batch can be dropped.

1. Read all 6 mandatory files
2. List: variants × sizes → how many base components to create
3. Check Figma for existing components on this page — note their IDs
4. Note which Figma Color variables exist for this component's token policy
5. **Icon check** — determine if this component has icon slots (any `data-helix-part` layer whose name ends in `-icon` or `-icon-end`, or a spinner slot). If yes, run the icon discovery flow below before Phase 2.

### Icon discovery flow (run in Phase 0 if icon slots exist)

**Scenario A — Icons already imported (Icons page exists with components):**
```js
// use_figma: check for Icons page
const iconsPage = figma.root.children.find(p => p.name.replace(/^[^\p{L}\p{N}]+/u, '').trim() === 'Icons'); // the page is '✨ Icons': ignore what comes before the name
const iconComps = iconsPage
  ? iconsPage.findAll(n => n.type === 'COMPONENT')
  : [];
return { hasIcons: iconComps.length > 0, count: iconComps.length };
```
If `hasIcons: true` → collect `iconMap = { 'Plus': componentId, 'ArrowRight': componentId, ... }` (Step 4 of `icons-to-figma`).  
Icon names in the map have **no prefix** — `'Plus'`, not `'IconPlus'` or `'tabler/Plus'`.  
Use this map in Phase 2 to create icon slots as INSTANCE nodes with INSTANCE_SWAP.

**Scenario B — Icons NOT yet in Figma:**
1. Grep the component's story and doc files for `Icon[A-Z]*` imports:
   ```bash
   grep -oE 'Icon[A-Z][a-zA-Z]+' \
     apps/storybook/stories/{Name}.stories.tsx \
     packages/core/src/components/{Name}/{Name}.doc.ts \
     2>/dev/null | sort -u
   ```
2. Run `.ai/skills/icons-to-figma.md` (Steps 3–5) for the found icon names (or default set if none found).
3. Collect the `iconMap` returned and use it in Phase 2.

**Record in gap analysis:** state which scenario applied and which icons were imported or found.

### Phase 1 — Build individual components

Create one Figma COMPONENT per variant × size × state combination (Phase 2.75 lists the states and where
their colors come from). Collect every component into one array as you create it (e.g.
`allComponents = []`) — Phase 3 needs ALL of them in a single `combineAsVariants` call.

```js
// use_figma: create one component
const comp = figma.createComponent();
comp.name = 'variant=primary, size=m, state=default'; // EXACT prop=value format, lowercase
comp.resize(width, height); // use token values from tokens.json component layer
comp.x = col * (width + gap);
comp.y = row * (height + gap);
allComponents.push(comp);
```

**Layout:** position doesn't matter at this point — Phase 7 lays the finished set out as a Propstar
property table. Just keep components from overlapping.

A `disabled` prop is its own `disabled=false/true` VARIANT (rule 10), NOT a BOOLEAN and not a `state` value.

### Phase 2 — Build anatomy layers

For each component, add internal layers matching the `data-helix-part` structure.

### Icon slot rule — color-aware creation (CRITICAL)

Icon slots (`*-icon`, `*-icon-end`) must have their stroke color bound to the correct token **before** being nested inside the COMPONENT.

**Plugin API limitation**: once an INSTANCE is inside a COMPONENT node, its children become inaccessible (`instance.children` returns `[]`) **while it, or any ancestor, is hidden** — to edit an existing hidden slot later, set `visible = true` on it and its hidden ancestors, edit, then hide them again (the BOOLEAN binding survives). You MUST set the stroke override while the instance is still a page-level node.

**Pattern — set stroke + size BEFORE nesting, set property refs AFTER:**
```js
// use_figma: create icon slot with correct stroke color per variant
const VARIANT_ICON_COLOR = {
  primary:   figma.variables.getVariableById('VariableID:...'), // icon/inverse (white)
  secondary: figma.variables.getVariableById('VariableID:...'), // icon/neutral
  ghost:     figma.variables.getVariableById('VariableID:...'), // icon/neutral
  danger:    figma.variables.getVariableById('VariableID:...'), // icon/inverse (white)
};
// Always bind to icon/* variables here — never text/*, even though the resolved
// color happens to match (see ADR / Icon.json colorRules: icons use their own tokens).

// Icon display size: match code usage (Button uses size={16} in Storybook → 16×16 in Figma)
const ICON_SLOT_SIZE = 16; // NOT the icon component's native 24×24

const iconComp = await figma.getNodeByIdAsync(iconMap['Plus']);
const newInst = iconComp.createInstance(); // lands on page root — children accessible

// Resize to display size BEFORE nesting (persists after nesting)
newInst.resize(ICON_SLOT_SIZE, ICON_SLOT_SIZE);

// Set stroke BEFORE nesting
const vec = newInst.children[0]; // VECTOR is accessible here
if (vec?.type === 'VECTOR') {
  const colorVar = VARIANT_ICON_COLOR[variant];
  const base = { type: 'SOLID', color: {r:0,g:0,b:0} };
  const bound = figma.variables.setBoundVariableForPaint(base, 'color', colorVar);
  vec.strokes = [bound];
  vec.fills = [];
  // Stroke WEIGHT = the ADR-002 › Icons real px for this display size (a resize never scales strokeWeight,
  // and the 24px master is 1.8): 12→1.3 · 14→1.4 · 16→1.5 · 18→1.5 · 20→1.7 · 24→1.8 · 28→2.0 ·
  // 32→2.2 · 36→2.4 · 40→2.8 (ICON_STROKE_PX_BY_SIZE in Icon/iconStroke.ts). Only exception:
  // Checkbox's mark, 1.5 at 12px (ADR-002 › Icons, stroke rule).
  vec.strokeWeight = 1.5; // ICON_SLOT_SIZE 16
}

newInst.name = 'button-icon';
newInst.visible = false;

// Find old slot using DIRECT CHILDREN ONLY — never findOne() on the variant
// findOne() recurses into nested instances, which crashes on dangling component refs
const oldSlot = comp.children.find(n => n.name === 'button-icon'); // ← direct children
const slotIdx = comp.children.indexOf(oldSlot);
oldSlot.remove();
comp.insertChild(slotIdx, newInst); // NOW nested — children inaccessible but override persists

// Set property references AFTER nesting (required — error if set before)
newInst.componentPropertyReferences = { visible: boolPropKey, mainComponent: swapPropKey };
```

**Icon color mapping (Helix DS):**
- `primary` / `danger` → `icon/inverse` (white icons on colored background)
- `secondary` / `ghost` → `icon/neutral` (dark icons on light background)

**When no icons are available (fallback):**
```js
// use_figma: create icon slot as plain frame placeholder
const iconSlot = figma.createFrame();
iconSlot.name = 'button-icon';
iconSlot.resize(16, 16);
iconSlot.fills = [];
iconSlot.visible = false;
comp.appendChild(iconSlot);
```

Plain frame placeholders must be replaced with real INSTANCE nodes once icons are imported.  
Note in the Phase 2 summary if fallback was used so Phase 4 can add INSTANCE_SWAP later.

### Full anatomy example (Button)

```js
// use_figma: add anatomy layers inside a component
const label = figma.createText();
label.name = 'button-label'; // matches data-helix-part
label.characters = 'Label';
comp.appendChild(label);
```

Layer order must match the visual order in code:
`spinner` (Spinner instance) | `button-icon` | `button-label` | `button-icon-end`

### Phase 2.5 — Auto-layout and sizing (MANDATORY before combineAsVariants)

Every component frame must have auto-layout configured. Do this PER COMPONENT before calling `combineAsVariants`.

### Sizing modes

| Mode | Figma value | When to use |
|------|-------------|-------------|
| Content hug | `'HUG'` | Default — component shrinks to its content + padding |
| Fixed | `'FIXED'` | Component has an explicit, non-responsive width |
| Fill container | `'FILL'` | Component expands to 100% of parent (triggered by `fullWidth` prop) |

**Rule: horizontal = HUG by default.** Only use FILL when the component has a `fullWidth` prop in code (`width: 100%` in CSS). Never leave it as FIXED unless the component genuinely has a fixed width in code.

**Rule: vertical = always FIXED.** Height is driven by the size token, not by content.

### How to read sizing from code

Before setting auto-layout, check the CSS and contract:
1. Does the CSS define `width: fit-content` or no explicit width? → HUG
2. Does the CSS define `width: 100%` or a `fullWidth` prop? → FILL mode exists
3. Does the CSS define `min-width`? → set `minWidth` on the component frame
4. Does the CSS define `max-width`? → set `maxWidth` on the component frame
5. Height values come from the size tokens (e.g. `--helix-button-height-m: 36px`)

### Button sizing reference (as-built)

**Bind to variables — never assign plain numbers. There is no `Component` collection in Figma** —
`component.*` tokens live only in code. Bind each property directly to whichever of
`Theme`/`Semantic`/`Primitives`/`Responsive` the matching `component.*` token resolves to: walk the alias
chain in `tokens.json` yourself (`component.button.height.*` → `semantic.size.*` — bind to
`Semantic`; `component.button.padding.x-*` → `primitive.spacing.*` — bind to `Primitives`).

**Typography is the one exception — never bind `fontSize`/`lineHeight` as loose Variables on the label
node.** Apply a real named Figma Text Style instead (`label.setTextStyleIdAsync(...)`). This isn't a
style preference — a loose binding silently misses `fontFamily`/`fontWeight` entirely, which is exactly
what happened to Button in production: see "Text Styles are mandatory, not a fallback" below for the
incident and the real fix.

**Code is the source of truth for which style name to use — Figma is reference only** (root `CLAUDE.md`
rule 8). Derive it from `tokens.json`: `component.button.fontSize.{size}` aliases to
`semantic.textStyle.{key}.fontSize` — that `{key}` (kebab-case, e.g. `caption-semibold`) converts to the
Figma Text Style name via `tokens-to-figma.md` Phase 6's naming convention (Title Case, `/`-joined:
`'Caption / Semibold'`). `contracts/figma-sync.json` only records whether the *live Figma file* currently
matches that — useful to catch drift, never the source you derive the name from.

```js
// Figma variable names per size — resolved one hop from tokens.json's component.button.* aliases.
// Button's size scale is s/m/l — see ButtonSize in Button.types.ts, the source of truth (not Figma).
const HEIGHT_VAR    = { s: 'size/s', m: 'size/m', l: 'size/l' }; // Semantic
const PADDING_X_VAR = { s: 'spacing/75', m: 'spacing/100', l: 'spacing/125' }; // Primitives
// fill/text — variant-keyed, not size-keyed. No entry for 'ghost' in fill (matches code: no
// component.button.fill.ghost token exists — ghost stays unbound/transparent).
const FILL_VAR = { primary: 'fill/primary/interactive/default', secondary: 'fill/secondary/interactive/default', danger: 'fill/danger/interactive/default' };
const TEXT_VAR = { primary: 'text/inverse', secondary: 'text/neutral', ghost: 'text/neutral', danger: 'text/inverse' };
// Named Text Style per size — derived from tokens.json: component.button.fontSize.s/m alias to
// semantic.textStyle.caption.semibold.fontSize, component.button.fontSize.l aliases to
// semantic.textStyle.body.m.semibold.fontSize. Kebab-case key -> Figma name via the Phase 6 convention.
const TEXT_STYLE = { s: 'Caption / Semibold', m: 'Caption / Semibold', l: 'Body / m / Semibold' };

const primByName = {}, semByName = {}, themeByName = {}, respByName = {};
figma.variables.getLocalVariables().forEach(v => {
  const cName = figma.variables.getVariableCollectionById(v.variableCollectionId)?.name;
  if (cName === 'Primitives') primByName[v.name] = v;
  if (cName === 'Semantic') semByName[v.name] = v;
  if (cName === 'Theme') themeByName[v.name] = v;
  if (cName === 'Responsive') respByName[v.name] = v;
});

// Apply per component after creating it (variant, size both come from the component's name)
comp.layoutMode             = 'HORIZONTAL';
comp.layoutSizingHorizontal = 'HUG';    // content-hug — default
comp.layoutSizingVertical   = 'FIXED';  // fixed by size token
comp.primaryAxisAlignItems  = 'CENTER';
comp.counterAxisAlignItems  = 'CENTER';
comp.paddingTop              = 0;   // not token-backed in code either — literal 0 is correct here
comp.paddingBottom           = 0;
comp.itemSpacing             = 8;   // icon↔label gap — no token exists for this yet in tokens.json
comp.setBoundVariable('height',       semByName[HEIGHT_VAR[size]]);
comp.setBoundVariable('paddingLeft',  primByName[PADDING_X_VAR[size]]);
comp.setBoundVariable('paddingRight', primByName[PADDING_X_VAR[size]]);

const fillVar = themeByName[FILL_VAR[variant]]; // undefined for 'ghost' — leave unbound, matches code
if (fillVar) comp.fills = [figma.variables.setBoundVariableForPaint(comp.fills[0], 'color', fillVar)];

const label = comp.findOne(n => n.type === 'TEXT' && n.name === 'button-label');
const textVar = themeByName[TEXT_VAR[variant]];
if (textVar) label.fills = [figma.variables.setBoundVariableForPaint(label.fills[0], 'color', textVar)];

// Typography: apply the real named Text Style — never bind fontSize/lineHeight loose on the node.
const textStyles = await figma.getLocalTextStylesAsync();
const style = textStyles.find(s => s.name === TEXT_STYLE[size]);
await label.setTextStyleIdAsync(style.id);
```

`paddingTop`/`paddingBottom` (always `0`) and the icon↔label `itemSpacing` (`8`) stay plain literals — they
aren't backed by a token in `tokens.json` today either, so there's nothing to bind to yet. That's a
pre-existing gap, not something this pattern papers over; add the token first if you want those bound too.

### Text Styles are mandatory, not a fallback

`tokens-to-figma.md` Phase 6 creates named, reusable Figma Text Styles (`'Caption / Semibold'`, `'Body /
m / Semibold'`, `'Heading / xl / Semibold'`, ...) that bundle all 4 typography properties — `fontSize`,
`fontFamily`, `fontWeight`, `lineHeight` — each bound to a Variable, in one object. **Every component
label must apply one of these via `setTextStyleIdAsync`. There is no manual fallback** — binding
`fontSize`/`lineHeight` as loose Variables directly on a text node, instead of applying a named style, is
not a lesser alternative, it's the specific bug already found and fixed once:

> *(`contracts/figma-sync.json`, `typographyGapFoundAndFixed2026-08-24`)* — "Component text should always
> be applied via a real named Figma text style (`setTextStyleIdAsync`), never a loose fontSize variable
> binding on its own — a loose binding misses `fontWeight`/`lineHeight`/`fontFamily` entirely and was the
> bug this note is recording so it isn't reintroduced."

```js
// use_figma: apply an existing named Text Style to a label
const textStyles = await figma.getLocalTextStylesAsync();
const style = textStyles.find(s => s.name === 'Body / m / Medium');
await label.setTextStyleIdAsync(style.id);
```

**If the exact style you need doesn't exist yet** (this happened for 4 of 20 styles on 2026-08-24 — see
the same `figma-sync.json` note), create it in `tokens-to-figma.md` Phase 6 first, bound to the same
`fontSize`/`lineHeight`/`fontFamily`/`fontWeight` Variables as its nearest sibling style. Don't reach for
a loose per-node binding as a shortcut instead — that's what caused the incident.

**Finding which style name applies to a given component/size — derive it from code, not from Figma:**
`tokens.json`'s `component.{name}.fontSize.{size}` aliases to `semantic.textStyle.{key}.fontSize` — that
`{key}` is the answer (kebab-case; convert to the Figma name via Phase 6's Title-Case-`/`-joined
convention). For Button: `component.button.fontSize.s`/`.m` alias to
`semantic.textStyle.caption.semibold` → `'Caption / Semibold'`; `.l` aliases to
`semantic.textStyle.body.m.semibold` → `'Body / m / Semibold'`. `contracts/figma-sync.json` records
whether the live file currently has that applied — check it to catch drift (or confirm the style already
exists in Figma before you build), not as the source of the name itself.

### Min/max-width

If the contract's `sizing.width.minWidth` or `maxWidth` is not `null`, set it:
```js
if (minWidth) comp.minWidth = minWidth;
if (maxWidth) comp.maxWidth = maxWidth;
```

Button has no min/max-width in CSS — leave as `null` per contract.

### QA — sizing checklist

- [ ] Every variant has `layoutMode = 'HORIZONTAL'`
- [ ] Every variant has `layoutSizingHorizontal = 'HUG'` (not FIXED)
- [ ] Every variant has `layoutSizingVertical = 'FIXED'`
- [ ] `paddingLeft`/`paddingRight` are *bound* to the matching `Primitives` variable (`spacing/*`, not a
      plain number that happens to match — check `boundVariables.paddingLeft` on the node)
- [ ] Gap matches itemSpacing between anatomy parts (still a plain literal — no token backs it yet)
- [ ] `height` is *bound* to the matching `Semantic` variable (`size/*`) — check `boundVariables.height`
      on the node, not just the rendered pixel value. Verify the size scale itself against the
      component's own `.types.ts` union (source of truth) before assuming ADR-002 › Sizes's generic 5-step
      ladder applies — Button's is `ButtonSize = 's' | 'm' | 'l'` only (`s`=24, `m`=32, `l`=40), not
      `xs`-`xl`
- [ ] `fills` on the component and on the label TEXT node are *bound* to `Theme` (`fill/*`, `text/*`)
      directly — there is no `Component` collection to bind to instead
- [ ] Label typography uses a real named Text Style (`label.setTextStyleIdAsync(...)`) — check
      `label.textStyleId` is set to a non-empty id, not just that the label *looks* right. **Never** a
      loose `fontSize`/`lineHeight` Variable binding on the node instead — that exact pattern was shipped
      on every Button label across all 40 size/variant/state combinations, silently missing
      `fontWeight`/`fontFamily` too, and wasn't caught by rendering alone (the pixel value looks fine
      either way). Fixed 2026-08-24 — see `contracts/figma-sync.json`'s `typographyGapFoundAndFixed...`
      note. Derive the *correct* style name from `tokens.json` (`component.{name}.fontSize.{size}` →
      `semantic.textStyle.{key}`), not from Figma — `figma-sync.json` only confirms whether Figma matches.

### Phase 2.75 — States (MANDATORY)

Build one component per variant × size × **state**, where `state` takes every value in the contract's
`figma.states` — from scratch, before the single `combineAsVariants` call (adding states to an existing set
later means rebuilding it; see Phase 3's CRITICAL note). Name format: `…, state=hover`.

Each state's look comes from `.ai/figma-expected/{Name}.json` (`pnpm figma:expected <Name>`), never from
guessing at CSS:

- **hover / press**: the fill/stroke/text the browser computes with the pointer over / pressed on it.
- **focus**: same colors as default, plus the focus ring — two DROP_SHADOW effects bound to Theme
  variables: an inner `spread 2` in `fill/page` (the outline offset) and an outer `spread 4` in
  `border/focus` (the 2px outline). Never a second stroke or an extra frame.
- **disabled**: exactly what code shows. Since 2026-10-02 most components use real disabled tokens
  (`fill/disabled`, `text/disabled`, `icon/disabled`, `border/neutral/light`) at opacity 1 — but a
  component may still use opacity (Chip: its variant colors at 0.72). Read it from the expected file.
- **invalid** (form fields): border `border/danger`.

### Phase 3 — Create COMPONENT_SET

After all individual components — both disabled states, from Phase 2.75 — are positioned:

```js
// use_figma: combine into component set
const compSet = figma.combineAsVariants(allComponents, figma.currentPage);
compSet.name = 'Button'; // PascalCase component name
```

`combineAsVariants` reads the `name` property of each component to infer VARIANT properties.
Name format: `prop1=value1, prop2=value2` — this creates the variant properties automatically.

**CRITICAL — call `combineAsVariants` EXACTLY ONCE per set, ever.** Never call it a second time on
components that already have `variantProperties` from a prior combine, even after moving them out onto a
page first. Discovered 2026-08-24: adding a `disabled` axis to an existing Chip COMPONENT_SET, and
separately adding icon/spinner anatomy to an existing Button COMPONENT_SET, both did this (extract children
→ mutate → `combineAsVariants` again) and both silently corrupted the set — the call completes without
throwing and reports the expected child count, but `componentPropertyDefinitions`/`variantProperties` then
throw `"Component set for node has existing errors"`, and every child's `.name` degrades to a garbled
`"=value, =value"` string with property-name prefixes stripped. **There is no repair API** — the only fix
is deleting the broken set and rebuilding the components from scratch (fresh `figma.createComponent()`
calls, never `.clone()` of anything that was ever inside a COMPONENT_SET) in one single `combineAsVariants`
call. What IS safe on an already-combined set: `appendChild`/`insertChild` of new anatomy layers directly
onto existing children (adding an icon slot, a spinner, a trailing icon — confirmed working repeatedly),
plus `addComponentProperty`/`componentPropertyReferences`/`editComponentProperty` — anything that doesn't
touch `combineAsVariants` or a child's `.name`. If a component needs a genuinely NEW VARIANT AXIS after
the fact (not just a Boolean/Text/InstanceSwap property), there is no safe in-place path: delete and
rebuild clean, in one pass, from the start.

### Phase 4 — Add component properties (BOOLEAN, TEXT, INSTANCE_SWAP)

After `combineAsVariants`, add properties and link them to anatomy layers.

**Order every property to match the component's Storybook Controls panel — within two groups, not
fully interleaved.** Figma's own Properties panel always groups Variant-type properties separately from
Boolean/Text/InstanceSwap, regardless of `addComponentProperty` call order or `combineAsVariants` order —
confirmed via `compSet.componentPropertyDefinitions` on Chip: `label`/`icon`/`iconEnd`/`dismissible` (added
via `addComponentProperty` after the set already existed) came back BEFORE `variant`/`size`/`checked`/
`disabled` (the original Variant axes), i.e. grouped by type, not creation order. True full interleaving
matching Storybook exactly (`variant, size, checked, disabled, icon, iconEnd, dismissible` all mixed) is
**not achievable** on this platform — don't attempt it. What IS controllable, and should always be done:
(1) order the segments in each component's name string (`variant=X, size=Y, checked=Z`) to match
Storybook's Variant-prop order; (2) call `addComponentProperty` for Boolean/Text/InstanceSwap props in
Storybook's order too. Skip props with no Figma equivalent: JS event handlers (`onClick`, `onChange`,
`onDismiss`) and behavioral props with no visual difference in the anatomy (e.g. `required` when no
asterisk is rendered). Never add a Boolean/Text/InstanceSwap property before its anatomy layer exists —
a property wired to nothing is worse than no property, since it looks complete in the panel but does
nothing when toggled.

### Icon slots need BOTH a BOOLEAN and an INSTANCE_SWAP property

An icon slot is controlled by **two** component properties bound to the *same* layer, not one or the
other — a `BOOLEAN` (is the icon shown at all?) and an `INSTANCE_SWAP` (which icon renders when it is
shown?). This matches what the Phase 2 icon slot rule already assumes
(`newInst.componentPropertyReferences = { visible: boolPropKey, mainComponent: swapPropKey }`) — create
both keys here before that binding happens.

```js
// use_figma: create both properties for one icon slot ('icon' → button-icon layer)
const boolKey = compSet.addComponentProperty('icon', 'BOOLEAN', false);
const swapKey = compSet.addComponentProperty('icon', 'INSTANCE_SWAP', defaultIconId);

// Set preferred values to every imported Tabler icon
// preferredValues take each component's KEY (component.key), not its node id
const preferredValues = await Promise.all(Object.values(iconMap).map(async id => ({
  type: 'COMPONENT', key: (await figma.getNodeByIdAsync(id)).key
})));
compSet.editComponentProperty(swapKey, { preferredValues });

// Link BOTH properties to the same layer in every child component
for (const comp of compSet.children) {
  const slot = comp.children.find(n => n.name === 'button-icon'); // direct children only — see findOne warning below
  if (slot?.type === 'INSTANCE') {
    slot.componentPropertyReferences = { visible: boolKey, mainComponent: swapKey };
  }
}
```

Repeat the same pair for `iconEnd` → `button-icon-end`. A duplicate base name (`icon` used for both the
BOOLEAN and the INSTANCE_SWAP) is fine — the actual property key is `name#nodeId` (see
`componentPropertyDefinitions` below), and the `nodeId` half is what Figma guarantees unique, not the name.

**Fallback — no icon library imported yet:** create the slot as a plain frame (Phase 2 fallback) and add
only the `BOOLEAN` property (standard visibility control) — there's no `INSTANCE_SWAP` without real icon
components to reference yet. Note in the Phase 4 summary that the fallback was used, so a later pass can
add the `INSTANCE_SWAP` property once icons are imported (see `icons-to-figma.md`).

### Other BOOLEAN component properties

Non-icon boolean props (e.g. `loading`) follow the same pattern, just without the INSTANCE_SWAP pairing:

```js
// use_figma: add a plain boolean property
compSet.addComponentProperty('loading', 'BOOLEAN', false);

// Link property to layer visibility on every child component
for (const comp of compSet.children) {
  const spinnerLayer = comp.findOne(n => n.name === 'spinner');
  if (spinnerLayer) {
    spinnerLayer.componentPropertyReferences = { visible: 'loading#0:1' };
    // The key after '#' is the property nodeId — read it from compSet.componentPropertyDefinitions
  }
}
```

**To get the correct property nodeId:**
```js
const propDefs = compSet.componentPropertyDefinitions;
// propDefs = { 'loading#0:1': { type: 'BOOLEAN', defaultValue: false }, ... }
// The key IS the propertyId to use in componentPropertyReferences
```

### Phase 5 — Bind Figma variables

For each layer that has a fill/stroke/text color, bind the corresponding Helix semantic variable:

```js
// use_figma: bind variables to fills
const allVars = figma.variables.getLocalVariables();
const varByName = {};
allVars.forEach(v => { varByName[v.name] = v; });

// Find the variable for this layer's role
// E.g. primary button background → 'fill/primary/interactive/default' — Theme collection
// vars use '/' for every grammar segment (role/interactive/modifier/state), not '-', and no
// 'color/' prefix (vars are fill/*, text/*, icon/*, border/*)
const fillVar = varByName['fill/primary/interactive/default'];

const oldFill = { type: 'SOLID', color: { r: 0, g: 0, b: 0 } };
const newFill = figma.variables.setBoundVariableForPaint(oldFill, 'color', fillVar);
layer.fills = [newFill]; // MUST reassign — setBoundVariableForPaint returns a NEW paint
```

**Token policy** from the contract's `tokenPolicy.allowed`:
- `color.fill` → `Theme` collection, variable names starting with `fill/`
- `color.text` → `Theme` collection, variables starting with `text/`
- `color.icon` → `Theme` collection, variables starting with `icon/`
- `color.border` → `Theme` collection, variables starting with `border/`
- `spacing` → `Spacing` collection, FLOAT variables
- Never use `Primitives` collection variables in component fills
- Collection names have NO system prefix: use `Color`, NOT `Helix / Color`

### Phase 6 — Audit (MANDATORY, blocks the sync)

1. `pnpm figma:expected <Name>` — writes `.ai/figma-expected/<Name>.json` (needs a spec in
   `scripts/figma/expected-styles.ts`; add one for a new component — use a story with **no `play`
   function**, a failing play covers the component with Storybook's error overlay).
2. Run `scripts/figma/audit-component.js` through `use_figma`, with `SET_ID`, `PAGE_ID` and `EXPECTED`
   (= that JSON) filled in. It checks: (1) colors bound to Theme, (2) spacing/radius bound, no negative gaps,
   (3) no spacer nodes, (4) every `figma.states` value present, (5) color parity with code in light and dark,
   (6) the border-always rule, … (12) lists: the count lives on the component that draws the items — a set that
   hands its list to another (Select → Menu, `list-delegated`) holds an exposed instance of it instead of a count
   property, and items inside a list set rest at state=default (contracts/figma-conversion.json → listCount).
   After a `pnpm figma:build`, it has already run: read its `audit`. `--audit` prints it filled in, for a set already in Figma.
3. Fix and re-run until `pass: true`. Then record in `contracts/figma-sync.json`:
   `"syncedCommit": "<git rev-parse HEAD>", "audit": { "pass": true, "commit": "<same>", "date": "…", "counts": {…} }`.
   `scripts/figma-drift.ts` refuses ✓ without it.

### Phase 7 — Property table (Propstar layout)

**Regenerate it every time a variant or a property changes — in the same step, never later** (owner's rule
2026-10-21). A new axis, a new value, a renamed property or a rebuilt variant leaves the old table's headers and
cells wrong (Avatar and AvatarGroup shipped with stale labels before this rule). The Phase 6 audit's `propstar` check
fails when a header names an axis or value the set doesn't have, a variant sits outside the table, or the table still
has the old `prop=value` labels.

**Which axis goes where** (owner 2026-12-25: states read top to bottom, never side by side; it replaces the 2026-12-17
layout, which had them as columns). **Rows** are, outermost first: the layout axes `fullWidth` / `orientation`, then
`invalid` when there is one, then `state` (default, hover, press, focus… one under the other), then `disabled` and
`isLoading` as their own groups at `state=default`. **Columns** are the look axes, outermost first: `variant`, then
`size`, then the rest (`checked`, `value.`, `options`…). IconButton (first table drawn this way, 2026-12-25): rows
state · disabled · isLoading (6), columns variant > size (12). Button: rows fullWidth > state · disabled · isLoading,
columns variant > size. `pnpm figma:build` draws it this way (`TABLE_OUTER_ROWS`).

- **New table:** `scripts/figma/propstar.js` — CONFIG `{ setId, rows: [{ props }], cols: [{ props }], base }`. A cell
  shows the variant whose props = base + row.props + col.props.
- **Redraw the table already on the page** (after any change, or to bring an old one up to date):
  `scripts/figma/propstar-rebuild.js` reads where each variant sits — no labels — and runs propstar.js's drawing code.
  `drop: ['hideLabel']` leaves an axis out when it stopped being a variant.
  It needs every row to share its row axes and every column its column axes. A set drawn with a one-off column
  breaks that — Chart's `state=hover` column holds one variant per chart type, each with its own `categories` — so
  draw it with propstar.js and an explicit CONFIG instead (Chart: rows variant × series, cols `state=default` ×
  categories 2–12 then `{ state: 'hover' }`, `base: {}`). Print the script with:
  `{ sed "s|__CONFIG__|{ setId: '602:362', drop: [] }|" scripts/figma/propstar-rebuild.js; sed '1,/── drawing ──/d' scripts/figma/propstar.js; }`

**Charts stretch like the code** (owner 2026-12-15). A designer resizes a Chart instance wider **or taller** and the
plot must follow proportionally — grid lines stretch along and spread evenly across, bars/lines/points move with their
category and value, y-axis labels stay left, the donut stays centred, the hover tooltip stays on its category and its
dashed line runs the full height. Each variant's height is FIXED and its `chart-canvas` FILL both ways with per-node
constraints; axis labels, points and the tooltip sit in a `{name}-anchor` frame (SCALE) so they move without growing. `scripts/figma/chart-responsive.js` sets it (idempotent); run it after rebuilding any Chart variant, and give
any new chart-like component the same constraints before it's done.

It reproduces Propstar's "Create property table": a `❖ {Name}` GRID frame, dashed `#9747FF` cells with 24px padding,
the real COMPONENT_SET over them. Only the real set — booleans are toggled in the panel, never expanded (rule 6).

**Grouped headers** (owner's layout 2026-12-15, first drawn on Switch). Every axis is **its property name in bold
(Inter Semi Bold 12) with a bracket over its values**, values below in Inter Medium 12, all in Propstar purple — the
annotation chrome, not design tokens:

```
                state                 disabled          ← column axes: name, bracket ⎴ ...
         default  hover  focus          true            ← ... values underneath
 c ┌ false ┌ s  [cell] [cell] [cell]   [cell]
 h │       s └ m  ...                                   ← row axes: the same turned 90° — the name vertical,
 e │ true  ┌ s                                            a bracket, the values beside it
 c └       └ m
```

- **Horizontal groups stay horizontal, vertical groups stay vertical:** column axes read top to bottom, row axes
  read left to right with their names rotated 90°. Never a horizontal axis name over the row labels.
- **Nested from the outermost axis** — the one that changes least — inwards: `checked ⎴ false / true`, inside each
  `size ⎴ s / m`. Each nested axis repeats its name and bracket inside every outer group.
- **A look flag drawn only at state=default is its own group** (`disabled`, `isLoading`, and `indeterminate`, which
  can't be checked): `state ⎴ default hover focus` beside `disabled ⎴ true` — never `disabled=false` repeated over every
  state, never `state=default` over the disabled column. A group without `state` (`size ⎴ s` → `disabled ⎴ false true`)
  keeps both values.
- Every axis shows its name, `variant` included (`variant ⎴ neutral info…`); the value alone sits under it.
- A row or column whose groups end early reaches its value down (or across) to the cells.
- Frames are named `Axis · {prop}` and `Value · {prop}={value}` — the audit reads those names, so never rename them.
  This is only the table's annotation: the variant *names* stay `variant=neutral, state=default`.

### Phase 7b — Doc card (every new component, and after every change)

Every component page is one card (owner's layout, 2026-10-22), drawn by `scripts/figma/doc-card.js`:

| Part | What | Tokens / styles |
|---|---|---|
| card | the page's doc frame (named like the component), vertical auto-layout, hugs its content | fill/page · radius/2xl · padding spacing/layout/l · gap spacing/layout/m |
| `doc-header` | `doc-title` (the name) + `doc-description` (720px wide) | Heading / 3xl / Bold, text/neutral · Body / l / Regular, text/neutral/light · gap spacing/s |
| `doc-divider` | 1px line, edge to edge | border/neutral |
| `doc-body` | the main `❖` table first, then every other set (`doc-section {Name}`: its name above its table) | Heading / m / Bold, text/neutral · gap spacing/layout/m / spacing/m |

**The card is always white**, so its texts read. A component that can't be seen on white (an inverse variant, a white
control on a white surface) gets a dark background on **its own table only, never on the card** (owner's rule
2026-10-22): `dark: true` puts the whole `❖` table on fill/inverse; when only some variants need it — and only for a set
with more than one variant, since a background on a single component would change the component — `dark: { axis, from,
to }` paints the table with a hard-stop linear gradient (no blend): fill/page, then fill/inverse only across the rows
(`axis: 'y'`) or columns (`'x'`) that need it. Set it per component in `DARK` in `scripts/figma/doc-cards.ts`.

The description is the component's `purpose` from its `{Name}.doc.ts` — the sentence Storybook's docs page opens
with, so both say the same thing. Never the conversion notes (those live in the set's own description and in
`figma-conversion.json`). To change it, change the `.doc.ts` and re-run the card.

`pnpm figma:doc-cards Button` prints the script with its CONFIG filled in (no names = every core page); paste it
into `use_figma`. It is safe to re-run: it keeps the tables and components, re-stacks them and rewrites the texts.
`propstar.js` puts a regenerated table back in the card, which hugs it.

### Phase 8 — One Figma file: the Community source (always)

**There is one Figma file** (owner 2026-12-05: "este es el archivo que debes usar"). `contracts/figma-sync.json`:
- `figmaFileKey` / `figmaFileUrl`: **7w45h4vr4gBrsPKIkj3TfM** (account martacondedieguez) — every script, build, fix and
  audit runs there. It is also the source of the Figma Community copy (`figmaCommunityFileKey`, same key), published at
  `figmaCommunityUrl`, which Storybook's View in Figma and the README open.
- `retiredFigmaFileKey`: 8iTiZ26AvebNtUwkkaKQ7m, the old working file (account martacondedesign). Nothing is built,
  fixed or mirrored there any more; node ids in older `notes` may still be its ids.

Record the audit (`audit-component.js`) as `audit` with `"fileKey": "<figmaFileKey>"` — `scripts/figma-drift.ts` takes an
audit recorded in the Community file as the Community audit (older entries keep their `auditCommunity`). Why one file:
with two, a fix made in one (Select's `description.`/`errorMessage.` toggles, 2026-10-21) never reached the other and
nobody saw it. Audit checks 13 (toggles) and 14 (names) catch that kind of drift inside the file.
`scripts/claude-figma-mirror-hook.mjs` only speaks up if the two keys ever differ again. The 4 layout components
(AppShell, PageHeader, SideNav, TopBar) aren't in Figma (rule 11b).

If the file can't be edited (the MCP says there is no access), stop and tell the owner: the Figma MCP must be signed in
as martacondedieguez, or that account must share the file as editor with the one `whoami` shows. Publishing the update
on Figma Community (Publish → Update) stays the owner's step.

## Output

A single Figma COMPONENT_SET per Helix component, with one COMPONENT per variant×size (and
disabled-state) combination, anatomy layers matching `data-helix-part` values, component properties
(VARIANT/BOOLEAN/INSTANCE_SWAP) wired to those layers, and every fill/stroke/text bound to a `Color`
collection semantic variable — never a hardcoded hex value.

## Regression checklist

After building the component:

- [ ] A floating element (Tooltip, Popover…) has `children` as an INSTANCE_SWAP whose preferred values are the contract's `figma.triggers` (`editComponentProperty(key, { preferredValues })`)
- [ ] A form field (form-field pattern) is fixed 320px wide in every variant, 600px with fullWidth=true, with its field / description / error on Fill and the open menu on Stretch (`.ai/maps/figma-conversion.md` → Form fields share one width)
- [ ] Prop order (ADR-004 › One prop order): Storybook's `meta.args` lists the Figma variants first, then the rest; Figma's
      properties follow the same order — `pnpm figma:story-order` + `pnpm docs:figma-map` show **Property order** ✓
      and **Storybook order** ✓. Re-check it on every change to a component's props, not only when building it
- [ ] Phase 6 audit returned `pass: true` and is recorded in `figma-sync.json` with `syncedCommit`
- [ ] `state` axis has every value in the contract's `figma.states`; figma-only properties are declared in
      the contract's `figma.properties`
- [ ] No negative `itemSpacing`, no spacer frames, every padding/gap/radius bound to a variable
- [ ] Every bordered layer has its stroke in every variant, same weight (border-always.md)
- [ ] The set sits in a Propstar property table (Phase 7)
- [ ] The page is one doc card with the `.doc.ts` purpose as description (Phase 7b, `pnpm figma:doc-cards {Name}`)
- [ ] Built and audited in the one Figma file (`figmaFileKey`, 7w45…), audit recorded with its `fileKey`, and the owner was told to publish the Community update (Phase 8)

- [ ] Component name matches code: PascalCase (`Button`, not `button`)
- [ ] VARIANT property names are lowercase (`variant`, `size`, `disabled`) — match code exactly
- [ ] VARIANT values are lowercase (`primary`, `xs`, `false`, `true`) — match TypeScript unions exactly
- [ ] `disabled`, `invalid` and every look-changing boolean are their own `false`/`true` VARIANT named like the prop — colors as in the expected file
- [ ] Every row of the component in `.ai/maps/figma-map.md` is ✓ (exact property parity, rule 10)
- [ ] Its **Stories → Figma** line is ✓ — every Storybook story mapped in `figma.stories`, as the owner decided (rule 11)
- [ ] BOOLEAN property names match code (`icon`, `iconEnd`, `loading`) — NOT `disabled`
- [ ] Icon slots have BOTH a BOOLEAN (visibility) and an INSTANCE_SWAP (which icon) property bound to the
      same layer via a single `componentPropertyReferences = { visible: ..., mainComponent: ... }` call —
      not just one or the other (unless the icon-library fallback applies, BOOLEAN-only)
- [ ] INSTANCE_SWAP `preferredValues` includes every icon in `iconMap`, not just the default one
- [ ] Layer names match `data-helix-part` values from `{Name}.tsx`
- [ ] Icon slot stroke color bound to correct token per variant (inverse for primary/danger, default for secondary/ghost)
- [ ] Icon slot stroke set BEFORE nesting inside COMPONENT (Plugin API limitation — see icon slot rule)
- [ ] Every fill/stroke/text bound to a `Color` collection semantic variable (not `Primitives`)
- [ ] No hardcoded hex values — all colors come from variables
- [ ] Default variant matches contract `default` field (`variant=primary, size=m`)
- [ ] `combineAsVariants` produced a single COMPONENT_SET, not scattered COMPONENTs
- [ ] All variants have `layoutMode = HORIZONTAL`, `layoutSizingHorizontal = HUG`, `layoutSizingVertical = FIXED`
- [ ] Height per variant matches size token (read from contract `sizing.height.values`)
- [ ] Padding matches token values per size (read from contract `sizing.figma.gap`)
- [ ] min/maxWidth applied if contract `sizing.width.minWidth/maxWidth` is not null

## Common API errors and fixes

Every row cost a real session time. Figma's message first, as it prints it, so a search for the error finds the row.
**Fake** = `scripts/figma/fake-figma.ts` throws it too, so `pnpm test:figma-build` catches it before a real call;
**builder** = `pnpm figma:build` never does it.

| Figma says / what you see | Cause | Fix | Caught |
|-------|-------|-----|---|
| `Cannot write to node with unloaded font "Inter Regular"` | `characters` (or a Text Style) set before its font is loaded — a new text node starts in Inter Regular, whatever style you apply next | `await figma.loadFontAsync(style.fontName)` for every style you'll use, **and** Inter Regular, before the first `characters` | fake · builder |
| `FILL can only be set on children of auto-layout frames` | `layoutSizingHorizontal = 'FILL'` before the node is appended, or inside a frame with `layoutMode = 'NONE'` | `parent.appendChild(node)` first, then set the sizing; the parent needs `layoutMode` | fake · builder |
| `HUG can only be set on auto-layout frames and text nodes` | HUG on a frame without `layoutMode` | set `layoutMode` first | fake · builder |
| A FILL child in a HUG parent snaps the parent to FIXED | Figma has no fill-inside-hug | the child hugs too (the builder rewrites it); FILL only where the parent's size is fixed | builder |
| `ABSOLUTE can only be set on children of auto-layout frames` | `layoutPositioning = 'ABSOLUTE'` before appending | append, then ABSOLUTE, then `x`/`y` | fake · builder |
| `Component set for node has existing errors`, child names turn into `=value, =value` | `combineAsVariants` called a second time on components that were in a set | **once per set, ever.** No repair API: delete and rebuild from fresh `createComponent()` calls | fake · builder |
| `Can only add component properties to a component set…` | `addComponentProperty` on a variant | call it on the COMPONENT_SET | fake · builder |
| `Can only set component property references on a node inside a component` | `componentPropertyReferences` on an instance still at page level | nest it first (style its vectors BEFORE nesting, wire the reference AFTER) | fake · builder |
| A property toggles only one of two things | `componentPropertyReferences` assigned twice on one node: the second replaces the first | one assignment with every field: `{ visible: boolKey, mainComponent: swapKey }` | builder |
| `componentPropertyReferences` key wrong | the property name instead of its key | use the key `addComponentProperty` returns (`name#id`), or `componentPropertyDefinitions` | builder |
| INSTANCE_SWAP preferred values do nothing / error | `preferredValues` given the node **id** | `{ type: 'COMPONENT', key: component.key }` — the component's *key*; the property's default is its *id* | fake · builder |
| `Setting figma.currentPage is not supported` | dynamic-page access | `await figma.setCurrentPageAsync(page)`; `await page.loadAsync()` before reading another page | fake · builder |
| `getLocalVariables` / `getLocalTextStyles` not supported | the sync APIs | `getLocalVariablesAsync`, `getLocalVariableCollectionsAsync`, `getLocalTextStylesAsync` | fake · builder |
| Padding is 0 after `setBoundVariable` | the variable was `undefined` (no Figma variable of that name) — it doesn't throw | look it up with a guard that reports the miss (`.ai/memory/agnostic-lessons.md`) | builder (`todo`) |
| Fill didn't change | `setBoundVariableForPaint` returns a NEW paint, the return value was dropped | `node.fills = [figma.variables.setBoundVariableForPaint(paint, 'color', v)]` | builder |
| Main component renders black, instances look right | the bound paint's own `color` is a black placeholder Figma falls back to | build it with the variable's resolved value: `{ type: 'SOLID', color: v.resolveForConsumer(node).value }` | builder |
| A `color-mix` state is the wrong color | paint opacity is ignored on a bound paint | a `state-layer` child with LAYER opacity (rule 2) | builder (the blueprint records the mix) |
| Focus ring missing or cut | spread only draws on a clipping frame, and a clipping parent cuts it | ring layer `clipsContent = true`, every frame around it `false`; a transparent control gets a fill/page fill | builder |
| Line too thin on a resized icon | `resize` never scales `strokeWeight` (the 24px master is 1.8) | set the ADR-002 › Icons weight for the display size (`ICON_STROKE_PX_BY_SIZE`) | builder |
| Icon stroke color won't stick | the instance is already nested: its children are inaccessible | style the vectors while the instance is at page level, then nest it | builder |
| `findOne` crashes with "Node with id X not found" | it recurses into instances with dangling component refs | walk direct children; never into an INSTANCE | builder |
| Icon appears too large | created at the icon's native 24×24 | resize the instance to the display size before nesting | builder |
| `editComponentProperty` can't change a VARIANT default | API limitation | the first variant in the array is the default: put it first | builder |
| The call times out | one script loops over a big set (Chart: 347 variants) searching the set per cell | cache lookups by key; over ~200 variants build in parts | builder (splits it) |
| `code` too long / the call is refused | `use_figma` takes at most 50 000 characters of code | `pnpm figma:build` minifies and sends each shared tree once, and splits what still doesn't fit into calls to run in order | builder |
| A parallel batch of `use_figma` calls is lost | the MCP drops parallel writes | send Figma scripts one at a time | hook (`claude-figma-serial-hook.mjs` stops a second call while one runs) |
| Every icon comes out as a placeholder and a new page lands at the top of the file | the page is called `✨ Icons` (and `🌁 Cover`…), a lookup for `'Icons'` finds nothing | match a page by its name without what comes before it: `p.name.replace(/^[^\p{L}\p{N}]+/u, '').trim() === 'Icons'` | builder (`build-component.js`) and this skill's snippets |
| The table has the states side by side (columns) | the 2026-12-17 layout, replaced 2026-12-25 | rows = `fullWidth`/`orientation` outermost, then `invalid` > `state` top to bottom, then `disabled`/`isLoading`; columns = the look axes (variant, size…) | builder (`TABLE_OUTER_ROWS` in `build.ts`), test in `build.test.ts` |
| Text is clipped or wraps oddly | `textAutoResize` left at NONE | `WIDTH_AND_HEIGHT` for a hugging label, `HEIGHT` for a filling one | builder |

## References

- `contracts/component.schema.json` — schema for all contracts
- `.ai/skills/ds-component-creator.md` — produces the contract, `.types.ts`, and `.tsx` files this skill
  reads in "Files to read BEFORE starting"; run it first if the component doesn't exist in code yet
- `.ai/skills/tokens-to-figma.md` — must run first to create variable collections; Phase 6 creates the
  named Text Styles this skill applies to labels
- `.ai/skills/icons-to-figma.md` — run in Phase 0 if component has icon slots
- `contracts/figma-sync.json` — an audit log of whether the *live Figma file* currently matches code for
  each component (variant/token match, Text Style names actually applied, known incidents). Code
  (`.types.ts`, `tokens.json`, contracts) is still the source of truth per CLAUDE.md › Governance —
  this file only tells you where Figma has drifted from it, or confirms a past fix landed; never derive
  a variable/style name or a size scale from it instead of from code.
- `packages/core/src/components/Button/` — canonical reference for anatomy + token bindings
