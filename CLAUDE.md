# Helix DS — Agent Contract

Helix is an AI-ready design system built on native HTML elements, Tailwind CSS v4, and Tabler Icons.
Scope: `@helixds`. Token prefix: `--helix-`. Data prefix: `data-helix-`.

## Stack

| Layer     | Choice                              |
|-----------|-------------------------------------|
| Base      | Native HTML elements + hand-written WAI-ARIA (see [ADR-001](docs/ADR/ADR-001-primitive-foundation.md)) |
| Styling   | Tailwind CSS v4 — config in CSS     |
| Icons     | @tabler/icons-react                 |
| Tokens    | DTCG 2025.10 JSON (`pnpm verify:dtcg`, official schema) → CSS vars + Tailwind @theme |
| Runtime   | React 19, TypeScript strict         |
| Monorepo  | pnpm workspaces                     |

## Critical rules

1. **Never add `<div>` for layout** — use the layout components in `packages/core/src/layout/`.
2. **Never render a Tabler icon directly — always go through the `Icon` component**
   (`packages/core/src/components/Icon/`, contract: `contracts/components/Icon.json`).
   `<IconPlus size={16} stroke={1.5} />` re-implements sizing/stroke/color/aria at every call site and
   drifts (that's exactly what happened before this rule existed — several components silently
   diverged from the contract's own "always 16px" wording). Every component that renders an icon —
   new or existing — must go through it instead: `<Icon icon={IconPlus} size={16} />`.
   - Component `icon`/`iconEnd` props take the Tabler icon **component reference**, not a
     pre-instantiated element: `icon?: TablerIcon`, not `icon?: React.ReactElement`. Consumers pass
     `icon={IconPlus}`, never `icon={<IconPlus size={16} />}`.
   - **Never pass `stroke` to change how heavy an icon looks** — `Icon` derives it from `size` via
     the stroke rule ([ADR-014](docs/ADR/ADR-014-icon-agnostic.md), `Icon/iconStroke.ts`). To
     re-weight icons, edit `ICON_STROKE_PX_BY_SIZE` (real on-screen px per size), not call sites.
   - `pnpm verify:icons` scans `packages/**/*.tsx` for a raw `<IconXxx>` JSX tag outside
     `packages/core/src/components/Icon/` (the one legitimate place it renders one) and reports any
     violation — run it after adding or touching a component with an icon.
3. **Token policy — not a blanket rule, has real exceptions:**
   - **Color:** always a `--helix-*` token. No exceptions. Also must pass WCAG AA contrast against its
     paired fill — see rule 9 below.
   - **Border-radius:** always a `--helix-*` token. No exceptions.
   - **Spacing/padding:** always a token, **except** values above `128px` (`primitive.spacing.32`,
     the top of the scale) — those have no token and are legitimately hardcoded px.
     **An off-scale distance (6px, 10px…) is never hardcoded:** split it into scale tokens across nested
     boxes — e.g. Badge's 6px side padding = 4px on the root (`spacing-2xs`) + 2px on an inner
     `badge-content` wrapper (`spacing-3xs`); Chip's 6px icon gap = 4px gap + 2px padding on `chip-icon`.
     Same structure in Figma: a nested auto-layout with each part bound to its spacing variable.
     A `calc()` that adds spacing tokens in one box (`calc(var(--helix-spacing-2xs) + var(--helix-spacing-3xs))`) is the
     same off-scale value hidden: Figma can't bind a sum. `pnpm verify:spacing-split` (pre-commit) refuses it.
   - **Groups:** elements of the same kind one after another (buttons, icon buttons, chips, badges) are
     `var(--helix-spacing-2xs)` (4px) apart — wider only between different groups. See
     `.ai/maps/patterns/group-spacing.md`.
   - **Component height:** driven by the shared size scale (see ADR-004) — but documented
     per-component exceptions exist (`Badge`, `Chip` use a local density model, not the control ladder).
   - **Form fields share one size set** (owner's decision 2026-10-21): Input, Textarea, Select and MultiSelect have
     one size, `m`, and no `size` prop. If one gets more sizes, all of them get the same ones — code and Figma.
     `pnpm verify:field-sizes` (pre-commit) enforces it.
   - **min-width / max-width / min-height / max-height:** variable, not tokenized — a per-component
     characteristic decided by the consumer, the component, or the pattern in use (e.g. Modal's
     `min-height: 400px`). There is no system token for this — a hardcoded px value here is correct,
     not a violation (see `Button.json`'s `sizing.width` note).
   - **Shadow:** reserved for surfaces that visually float above other content — Modal, Tooltip,
     Popover, Menu (see [ADR-005](docs/ADR/ADR-005-elevation-policy.md)). Never use shadow on inline
     content groupings like `Card` (and anything composed from it, e.g. the StatCard metric-card
     pattern) — Helix is a flat design; a `box-shadow` there reads as
     "this floats" when it doesn't. `component.input.shadow.focus` is a different concept (a focus-ring
     glow) and isn't covered by this rule.

   - **Show/hide parts:** an optional part that only appears/disappears (icon, iconEnd, dismiss ×…) is a
     boolean prop that carries its own spacing — toggling it never changes the container's paddings — and a
     BOOLEAN property in Figma, not a VARIANT (`.ai/maps/patterns/show-hide-parts.md`).
   - **Border always:** a component with a border has it in every variant and state, same width — states
     change only its color (`.ai/maps/patterns/border-always.md`), in code and in Figma.
   - **Disabled dims everything:** a disabled component turns all its text — label, description, required `*`,
     a group's legend — to its `text.disabled` token (the error message keeps its danger color), with real colors,
     never opacity; in Figma disabled has no hover/focus/invalid variants (`.ai/maps/patterns/disabled-state.md`).

   Token names live in `.ai/maps/prop-map.md`.
4. **Component hierarchy** — Helix core wraps a native HTML element directly (`<button>`, `<select>`, `<input>`, ...) and adds ARIA by hand where the native element doesn't already cover it. Components with **no native equivalent** (Modal, Popover, Menu, Tabs, Tooltip, ...) need an explicit primitive choice before implementation, recorded in their contract's `rationale` (what was chosen, the alternatives rejected and why) — never a per-component ADR; `docs/ADR/` is for system-wide decisions only (owner's decision 2026-12-05). See [ADR-001](docs/ADR/ADR-001-primitive-foundation.md).
5. **Prop vocabulary** — canonical names in `.ai/maps/prop-map.md`. Anti-synonyms are invalid.
6. **New component requires a contract** — create `contracts/components/{Name}.json` first (with its `archetype`;
   if that family has a playbook in `.ai/maps/archetypes/`, add the component to it), then the
   implementation, then run `pnpm docs:manifest` (see below) so `contracts/manifest.json` picks it up.
   Building it also means creating everything the stability criteria check ([ADR-018](docs/ADR/ADR-018-stability-criteria.md)):
   a story per variant, size and authored state; a keyboard `play` test per key in `a11y.keyboardNav`;
   `<MotionConfig reducedMotion="user">` around any Motion animation; an eval prompt. Then run
   `pnpm verify:stable --only {Name}` — the browser tests of that component only, ~1 min (owner's decision
   2026-12-15: the full run, ~20 min over every component, is for a pull request, not for each component).
6a. **One prop order, in Storybook and in Figma — every time a component is created or its props change**
   (owner's rule 2026-10-21): first the props that are Figma VARIANTs, then all the rest, each group in the same
   order on both sides. In Storybook it's the key order of the story file's `meta.args`; in Figma it's the variant-name
   order and the order the other properties are created in (`scripts/figma/reorder-props.js`). Adding, renaming or
   removing a prop means updating both, then `pnpm figma:story-order` (Storybook running) and `pnpm docs:figma-map`:
   the component's **Property order**, **Storybook order** and **Storybook props** lines must all be ✓ before it's done.
   Storybook's props table, the contract and the docs page's Code → Figma table list **the same props, no more, no less**
   (className is hidden from Storybook on purpose): a prop the table shows is in the contract (a native attribute goes in
   `figma.propertyMap`), a contract prop shows in the table (`control: false` when it can't be edited), and a story never
   invents args that aren't props. The Code → Figma table is built from the props table at render time, so it follows
   every add, remove, rename or move on its own.
   **A prop that lives on a child component in Figma is shown as such** (owner's rule 2026-10-21): each option's label
   on Checkbox, the action texts on Modal's Buttons, a series' name on ChartLegendItem… The contract records it in
   `figma.childProps` (`{ "<prop>": [{ "component", "property", "note" }] }`; a list handed to another Helix component is
   found in the code), and the Code → Figma table shows `🎨 On the child X · property` under the component's own one.
   A new component with children, or a prop that moves into one, isn't done until its childProps are written.
6b. **Status is computed, never hand-edited** ([ADR-018](docs/ADR/ADR-018-stability-criteria.md)) —
   `pnpm verify:stable` sets it: **draft** = the component exists and works, but one of the 8 automatic
   criteria fails · **beta** = all 8 pass (contract, types, tokens, stories + axe, keyboard tests, AA
   contrast in light and dark, reduced motion, eval), not in Figma yet or out of date there · **stable** =
   beta + in Figma **and aligned with code**. Figma is the one manual step, done only when asked;
   `contracts/figma-sync.json` records it — set the entry's `syncedCommit` to the commit you synced against.
   The Figma column: ✓ aligned · ⚠ in Figma but tokens/CSS/props/anatomy changed since
   (`scripts/figma-drift.ts`) · ✗ not in Figma · – not required (Layout components, rule 11b). Changing a stable component drops it to beta until Figma is updated.
   ✓ also requires a passing **Figma audit** recorded in `figma-sync.json` (`scripts/figma/audit-component.js`:
   every state, colors bound and matching code in light/dark, spacing bound, no spacer nodes, border always) —
   see `.ai/skills/components-to-figma.md` → "Non-negotiable rules" and Phase 6.
7. **Read the contract before touching a component** — the contract defines what the component IS.
8. **Figma is reference only** — Helix contracts always win over Figma output.
9. **Every new or edited text/icon color token must pass WCAG 2.2 AA color contrast** — 4.5:1 for normal
   text, 3:1 for large text (≥18px, or ≥14px bold) and non-text UI components (icons, focus rings, borders
   that convey meaning). This is not optional and not covered by "trust the semantic scale" — two roles at
   the same named step (e.g. `danger` vs `success`/`warning`/`info` all at primitive `.700`, `danger` at
   `.600`) can diverge in actual luminance. Check the specific text/fill (or icon/fill) pair you're adding,
   not just that both sides are tokens. Storybook's a11y addon has `color-contrast` enabled
   (`apps/storybook/.storybook/preview.ts`) and will catch this in the Accessibility panel — but don't rely
   on noticing it there after the fact; compute or verify contrast before considering a color-token change
   done, the same way `pnpm verify:tokens`/`pnpm docs:token-exceptions` are run before considering a token
   change done. This applies to **both** light and dark mode independently — a pair fixed in one theme is
   not guaranteed to pass in the other (dark mode's values come from `packages/tokens/src/tokens.dark.json`,
   the DTCG resolver's dark context, which picks its own value per token; check each theme's actual resolved
   pair, don't assume symmetry).
   **Disabled is exempt** (owner's decision 2026-10-20, WCAG 1.4.3 "incidental": text or icons that are part of an
   inactive component). Everything inside a disabled component — label, description, required *, icon — uses
   `text/disabled` / `icon/disabled` and is never held to 4.5:1 or 3:1; it never drops a component's status. The
   contrast criterion skips any node inside `[disabled]`, `[data-disabled]` or `[aria-disabled="true"]`
   (`apps/storybook/.storybook/test-runner.ts`) — axe alone only exempts a disabled control's own `<label>`.
10. **Status icons use `--helix-color-icon-*`, never `--helix-color-text-*`** — the two diverge in dark
   mode on purpose: `text-{info,success,warning,danger}` is a pale tone tuned for text on a colored tint
   (Badge, Chip), `icon-*` is the saturated tone for an icon on the plain page/surface (Toast, Status,
   trend arrows, validation icons). Coloring an icon with `text-danger` makes it read washed-out pink next
   to every other dark-mode error icon. Exception: an icon sitting *on a colored tint* matches its label's
   `text-*` tone (Badge's `badge-icon-*`, Chip's CSS).
11. **Alphabetical component order — Storybook and Figma match.** Components are listed alphabetically
   (English, case-insensitive) in Storybook's Components and Layout sections (`storySort` in
   `apps/storybook/.storybook/preview.tsx`) **and** as Figma pages: `🌁 Cover · 📖 About Helix · - · ✨ Icons · - · --- COMPONENTS ·` every core
   component A→Z. Pages are found by their name without the emoji before it (`✨ Icons` is the Icons page). A new component's Figma page is inserted at its alphabetical position, never appended at the
   end. Stories inside one component keep their file order.
11b. **Nothing from Storybook's Layout or Pages sections is built in Figma — for now** (owner decision
   2026-10-21). AppShell, PageHeader, SideNav, TopBar and the page stories (Dashboard, Form, Data analytics…)
   stay in code and Storybook only. `pnpm verify:stable` marks Layout components' Figma column `–` (not
   required), so they reach stable on the 8 automatic criteria alone.
12. **A Figma component page shows the component once, in one doc card** (owner's layout 2026-10-22): a white
   rounded frame (fill/page, radius/2xl, padding spacing/layout/l) with the component's name, its description — the
   `purpose` from its `{Name}.doc.ts`, the sentence Storybook's docs page opens with, never conversion notes — a divider
   edge to edge (border/neutral), then the Propstar table(s); a child set (ChartTooltip…) gets its name above its table.
   The card is always white so its texts read: a component that can't be seen on white gets a dark background
   (fill/inverse) on its own table only, never on the card — and when only some of a set's variants need it, a hard-stop
   gradient (white, then dark only behind those rows or columns; never on a single-variant component).
   `scripts/figma/doc-card.js` draws it (`pnpm figma:doc-cards [Name]` fills it in): run it on every new component and
   after every change to a component's page or purpose. **There is one Figma file** (owner 2026-12-05): `figma-sync.json` →
   `figmaFileKey` (7w45…, also the Figma Community source) — every build, fix and audit happens there (Phase 8); the old
   working file (`retiredFigmaFileKey`, 8iTi…) is retired. The Propstar table holds only the real
   COMPONENT_SET — boolean properties are toggled in the properties panel, never expanded into columns of
   instance copies (they read as extra variants). Its headers are grouped (owner 2026-12-15): each axis is its name in bold
   with a bracket over its values — column axes horizontal, row axes vertical (name rotated 90°), nested from the
   outermost axis in; `disabled`/`isLoading` get their own group beside `state` (`scripts/figma/propstar.js`, Phase 7).
   Details: `.ai/skills/components-to-figma.md`, rules 6 and 9.
13. **Fixing a component never uses a hand-typed value — and the token is the owner's choice.** A fix only
   ever swaps in tokens that already exist in `tokens.json`. Before changing anything, present the candidate
   tokens (2–3 when there are), what each one does, and why one is the better option than the other — then
   wait for the design-system owner to pick. Never pick a token yourself, never write a raw px/hex/weight, and
   never create a new token without asking first. Enforced: `scripts/claude-owner-gate-hook.mjs` makes Claude Code
   ask the owner before any change to `tokens.json`, a contract or `prop-map.md` — when it asks, the options
   and your recommendation must already be in the conversation, so the owner approves a choice, not a surprise.
14. **Human review never counts in any score.** `a11y.humanReview` (and any other review by a person) is
   recorded and shown, but never averaged into a component's score, the Accessibility score, Design System
   Health or the stability status. Only automatic checks are scored.
15. **A new or changed component must pass every accessibility check (`pnpm a11y all {Name}`) before it's
   done.** If anything fails — when creating it, or when it's attached/published — say so plainly: which check,
   which story and element, why it fails (WCAG criterion), and the options to make it pass (per rule 13, with
   the tokens to choose from). Don't publish it silently as if it passed.

16. **Figma properties = code props, exactly** (owner's decision 2026-10-20). Every prop a designer can see has a
   Figma property with the **same name**, shown the **same way** in the properties panel: a code union is a VARIANT
   with the same values; a code boolean is an on/off toggle — a BOOLEAN when it only shows/hides a part
   (`required`, `dismissible`…), a `false`/`true` VARIANT when it changes the look (`disabled`, `invalid`,
   `checked`, `isLoading`…: a Figma BOOLEAN can't change a color); a string is TEXT (`children` stays `children`);
   an optional string part is BOOLEAN `name.` + TEXT `name`; an icon is BOOLEAN `name.` + INSTANCE_SWAP `name` — the property that is the code prop keeps its name, the Figma-only helper toggle gets a `.` at the end and comes first. The only
   Figma-only property is `state` (hover / press / focus / open) — CSS pseudo-classes, never `disabled`/`invalid`.
   **The conversion standard** — every rule by type, how variants are drawn (disabled only at `state=default`…) and
   the common patterns (form-field, checkable, group, action, overlay, layout-slot) — is
   `contracts/figma-conversion.json` (read by the scripts; owner-gated) explained in `.ai/maps/figma-conversion.md`.
   It's approved once: a new component or prop converts by it with no per-component approval; the owner is asked
   only for a prop no rule covers (`pnpm figma:props`, pre-commit) or a component exception (`figma.propertyMap`).
   Figma's properties also come in **the same order as Storybook's props table**, and both list the props that are
   Figma variants first, then the rest (Figma can't interleave them; Storybook follows via each story's `meta.args` order —
   `pnpm figma:story-order`, figma-map's **Storybook order** line). Every component's code-vs-Figma listing: `.ai/maps/figma-map.md` (`pnpm docs:figma-map`, Figma side read from
   the snapshot `.ai/figma-props.json`). A component isn't synced until all its rows are ✓.

## Workflow commands

```
pnpm contract <Name>        scaffold a new component contract — --like <Sibling> / --archetype <family> start it from
                            its family's template (shared props, parts, sizing, states, a11y, figma.states; TODO:s for
                            the rest), --dry-run prints it
pnpm helix brief <Name>     everything to read before building or changing a component, in one read: contract, its
                            tokens resolved, patterns, family rules, code → Figma table, status, files (counts as
                            reading the contract for the contract hook)
pnpm figma:blueprint <Name> (Storybook running) each variant's layers, auto layout, bound tokens, text styles, icons and
                            light/dark colors, read from code → .ai/figma-blueprint/{Name}.json
pnpm figma:build <Name>     the use_figma script that builds the whole new set from the blueprint + figma-map: page,
                            variants, bindings, other Helix components as instances, one combineAsVariants, properties,
                            Propstar table, doc card, and the Phase 6 audit at the end. Prints the plan, its gaps and what
                            the audit finds on a fake Figma first (--out file.js; a set over 50 000 characters comes as
                            file-1.js, file-2.js…, run in order). --audit prints the audit alone, for after a fix.
                            `pnpm test:figma-build` runs it on the fake Figma
pnpm figma:rehearse         what the Figma builder can draw today, for every core component: spec → blueprint → plan →
                            the whole script on the fake Figma. ✓ ready · ⚠ gaps (fix the builder or spec BEFORE a build) ·
                            ✗ fails · no blueprint / no spec. Writes .ai/maps/figma-builder-coverage.json and the table in
                            components-to-figma.md (pre-commit, ~3 s). --blueprint re-measures first (Storybook running)
pnpm figma:spec <Name>      a new Figma spec (scripts/figma/expected-styles.ts) from the contract and figma-map: every VARIANT
                            as an axis, the Figma states, args, blueprintArgs that render every optional part, the anatomy's
                            parts. --check (pre-commit): every spec walks its component's Figma VARIANTs with every value;
                            known gaps live in scripts/figma/spec.ts KNOWN, each with its reason
pnpm verify:dtcg            validate packages/tokens/src/tokens.json against the official DTCG 2025.10 JSON Schema
                            (vendored in packages/tokens/schemas/) — values in their standard shape ({ value, unit },
                            color objects…), converted only by packages/tokens/src/dtcg.mjs — plus tokens.dark.json and
                            helix.resolver.json (the 2025.10 Resolver: light/dark themes), resolving each theme and
                            checking every alias reaches a token of its type. Runs in pre-commit
pnpm verify:contract        validate a contract's own structure against component.schema.json + prop-map
                            (schema/naming only — does NOT read the implementation; see verify:types for that)
pnpm verify:archetypes      the family playbooks (.ai/maps/archetypes/*.md) agree with the contracts: every contract has
                            an `archetype`, a playbook lists exactly its family's components, names no component that
                            doesn't exist (unless declared in `gaps`), and every rule carries an evidence tag that
                            resolves — [Name.neverUseFor|purpose|rationale], [pattern: x] or [proposed] (a rule waiting
                            on the owner; --proposed lists them). No AI. Runs in pre-commit
pnpm verify:contract-tokens a component's contract (`tokens`, the one source of Storybook's Tokens panel) matches its CSS
                            in globals.css: every token listed exists in helix.css, every var(--helix-*) the CSS applies
                            is listed, every raw value (hex, rgb(), px…) has a `value` row. --fix appends the missing
                            rows from the CSS (never removes one, never picks a token); --only <Name,Name>. Runs in pre-commit
pnpm docs:missing-tokens    every raw value a component applies with no token (contract `value` rows), grouped by category,
                            each value once with the components that use it and their count → .ai/maps/missing-tokens.json,
                            shown in Storybook's Foundation › Missing Tokens (owner 2026-12-17). Pre-commit regenerates it;
                            CI checks it's current. min/max sizes and distances above 128px (rule 3) are listed apart as allowed
pnpm verify:field-sizes     Input, Textarea, Select and MultiSelect (pattern form-field) share one size set — today m only,
                            no size prop; one field with more sizes fails it. Runs in pre-commit
pnpm verify:spacing-split   no padding or gap in globals.css adds spacing tokens in one box (calc(2xs + 3xs) = 6px): an
                            off-scale distance is split across nested boxes, one token each (rule 3). Runs in pre-commit
pnpm verify:no-dashes       no em dash (—) or en dash (–) as a separator in any text Storybook shows (stories, .doc.ts,
                            .types.ts JSDoc); colon, comma or parentheses instead (owner 2026-12-16). Runs in pre-commit
pnpm generate:types <Name>  scaffold {Name}.types.ts from an approved, props-filled contract
                            (--dry-run prints instead of writing; refuses to overwrite an existing file)
pnpm verify:stable          compute every component's status (draft/beta/stable) from the 8 criteria in
                            ADR-018 — needs Storybook running; --details lists what's missing.
                            --only <Name,Name>: browser tests for those components only, the rest keep their last
                            results (~1 min) — while building or changing a component. Run it in full before a PR.
                            --skip-browser: recompute from the last results in seconds. A shallow git clone is
                            unshallowed first (otherwise every component reads as changed since its Figma sync)
pnpm verify:storybook-tokens every primitive.* and semantic.* token must appear (as its CSS var) on a Foundation story.
                            Renders the Foundation stories in Node (no Storybook needed, ~3 s) and runs in pre-commit, so
                            a commit that leaves a token off Storybook is refused. --url <storybook> checks a running one
                            instead (what verify:stable does at its end). The pages build every row from tokens.json
                            (apps/storybook/stories/Foundation/_tokens.tsx), so a new or changed token shows with no edit.
                            A whole new category (not in CLAIMED, _tokens.tsx) prints a ⚠️ warning: stop and tell the
                            design-system owner so you review it together before it ships
pnpm test:storybook-tokens  tests behind it (pre-commit too): every var a page computes exists in helix.css, every value it
                            prints equals the CSS (light and dark shadows), every hand-written var() exists, every story
                            renders, a new category shows on its own, and the gate fails on a sabotaged copy
pnpm lint                   @helixds/eslint-plugin over apps/ — wrong import path, anti-synonym props/values,
                            raw colors, raw spacing, native controls, component stories without working Controls
                            (helix/story-has-controls; `pnpm lint:stories` runs it in pre-commit) — also live in the editor via eslint.config.mjs.
                            After editing prop-map.md, a contract, tokens.json or core's index.ts, run
                            `pnpm --filter @helixds/eslint-plugin build:data` (its tests fail while stale).
                            Claude Code runs it on every file it edits (.claude/settings.json →
                            scripts/claude-lint-hook.mjs) and gets the problems back to fix in the same turn
pnpm test:lint-hook         test that Claude Code lint hook
                            Before that, scripts/claude-contract-hook.mjs (PreToolUse) denies writing a file that
                            imports @helixds/react until every Helix component the change touches has had its contract read
                            this session (helix_get_contract, the contract/.types file, or `pnpm helix component`)
pnpm test:contract-hook     test that Claude Code contract hook
                            scripts/claude-owner-gate-hook.mjs (PreToolUse) stops any edit to tokens.json, a contract
                            or prop-map.md — by Edit/Write, `pnpm token:add`, `pnpm contract`, or a shell write — and
                            asks the design-system owner to approve it (rule 13 as a gate, not just a sentence)
pnpm test:owner-gate-hook   test that Claude Code owner-gate hook
                            scripts/claude-figma-props-hook.mjs (PreToolUse on the Figma MCP's use_figma) stops any Figma
                            script that adds, renames or deletes a component property, combines variants or renames a
                            variant, and asks the owner with that component's code-vs-Figma table from figma-map.md
                            (every code prop, the Figma property it must be, what Figma has, order, Figma-only extras) —
                            rule 16's naming is approved by the owner, never chosen by the agent
pnpm test:figma-props-hook  test that Figma properties hook
                            **Ask once, then run** (owner 2026-12-15): before any Figma work that changes properties, write the
                            whole plan to .ai/figma-batch.json — { components: [...], changes: "what each one gets", expiresAt }
                            (git-ignored). The owner gate asks the owner once with that plan; until expiresAt, Figma scripts on
                            those components run without asking. A component outside the plan still asks
                            scripts/claude-figma-mirror-hook.mjs (PostToolUse on use_figma): only when figmaFileKey and
                            figmaCommunityFileKey differ, tells the agent to repeat a write on the Community file. Since
                            2026-12-05 they're the same file (7w45…), so it stays quiet
pnpm test:figma-mirror-hook test that Figma mirror hook
                            scripts/claude-figma-serial-hook.mjs (PreToolUse + PostToolUse on use_figma): one Figma script at a
                            time — a second use_figma call while one is still running is stopped (the MCP loses parallel calls)
pnpm test:figma-serial-hook test that one-call-at-a-time hook
                            scripts/claude-error-trace-hook.mjs (PostToolUseFailure, and PostToolUse on MCP tools and Bash): every
                            tool error a session hits — a Figma script that throws, a failed command, an edit that doesn't apply
                            — one line in quality/session-errors/<YYYY-MM>/<session>.jsonl (tracked: one file per session, so
                            nothing conflicts and a cloud session's errors survive its container), plus the minutes until the same
                            tool worked again. The tool, the error's first line, a command's first words: never code or output
pnpm test:error-trace-hook  test it and its report
pnpm eval:errors [YYYY-MM]  a month of session errors (no month: last month) → quality/session-errors/<YYYY-MM>.md: errors
                            grouped by kind, most expensive first, new vs already in components-to-figma's error table, by
                            tool. A monthly scheduled task (1st, 8:43 Madrid) runs it, writes its "Proposals" and opens a PR
pnpm setup:ai <app>         install Helix's agent context in an app: AGENTS.md, plus the MCP server (.mcp.json) and
                            the three hooks above (.claude/settings.json), run from this clone (${HELIX_DS_DIR:-path}).
                            In an app, the owner gate guards node_modules/@helixds and patches/ instead of tokens.json
pnpm test:setup-ai          test it end to end on throwaway apps. Other agents get the same guardrails: Cursor
                            (.cursor/mcp.json + it runs .claude/settings.json's hooks), Codex (.codex/config.toml +
                            .codex/hooks.json) and Gemini CLI (.gemini/settings.json) — when the app has their folder,
                            or with --with codex,gemini. scripts/hook-io.mjs translates each agent's payload and answer,
                            so each hook is written once
pnpm test:hook-agents       the hooks fed Codex's and Gemini's real payloads (apply_patch, write_file, replace…)
pnpm eval:traces            what the hooks caught in real sessions — every lint block, contract denial and owner-gate
                            ask is a line in evals/traces/hooks/*.jsonl (git-ignored, never code; HELIX_TRACES=off
                            to stop): rules broken most, contracts skipped, whether agents recover. Feeds
                            evals/error-analysis.md. `pnpm test:traces` tests it
pnpm eval:timeline          where agent time goes, from the Claude Code transcripts on this machine. TTFW (time to
                            first write) is the key speed metric (ADR-020). --match helix --components: one row per
                            component build · --explain <Name>: why one build was slow
pnpm eval:speed             record those builds (TTFW, agent time, reads, writes, checks, Figma calls) in
                            quality/agent-speed.json + quality/agent-timeline.html (in color on white, prompt text left out) — Storybook's
                            Metrics/AI/Speed, Dashboard and Timeline stories; run it on the machine that built
                            the component (transcripts are local). Metrics/Health › Table lists every metric
                            It keeps every build in folders named after Helix, and the timeline keeps the blocks recorded
                            on other machines. Components created in one turn get only their own files' writing time
                            (`batch`, ≈ in the table) and no TTFW
                            Each build also gets `steps`: the time after the first write split by process (contract and
                            tokens, component, stories, documentation, checks and fixes; in Figma: design, documentation,
                            review), shown in the Dashboard's Time per process table. `pnpm test:timeline` tests it
pnpm helix:mcp              @helixds/mcp — MCP server (stdio, registered in .mcp.json): helix_get_contract,
                            helix_search_tokens, helix_validate_snippet, helix_list_components,
                            helix_get_pattern, helix_get_archetype. Same data as `pnpm helix` (scripts/helix-query-lib.ts)
pnpm test:mcp-installed     pack tokens/react/eslint-plugin/mcp, npm-install the tarballs in a throwaway app and call
                            every MCP tool through `npx @helixds/mcp` there — the server outside the repo (~1 min)
pnpm helix tokens <concept> find tokens by what they're for ("danger background") — same search as the MCP tool
pnpm helix validate <file|-> lint + type-check code against Helix, exit 1 if not valid — helix_validate_snippet
                            from a terminal (every MCP tool has a `pnpm helix` command, same library)
pnpm helix dashboard        AI-readiness view: health score, the 5 signals behind it (readiness, Figma,
                            eval pass rate, rule compliance, governance coverage), gaps and data freshness —
                            read-only; `pnpm quality snapshot` records it for Storybook's Metrics page
pnpm verify:types           check every contract's props are present in its {Name}.types.ts
                            (the actual contract-vs-implementation check, for prop types specifically)
pnpm verify:props           check prop names against prop-map
pnpm verify:icons           check every Tabler icon renders through the Icon component
pnpm a11y:flows             (Storybook running) sends every form in Storybook with the keyboard only: Tab reaches every
                            control and the submit, a failed submit moves focus to the first invalid field (never left
                            on the button), every aria-invalid has a linked message, focus never falls to <body> while
                            it runs or after, one announcement per submit at most, a group's error linked on each option.
                            Rules: .ai/maps/patterns/form-validation.md. Runs in CI
pnpm test:a11y-flows        tests that check on planted barriers (tabindex=-1, Tab trap, <div> submit, focus left on the
                            button, unlinked message, native disabled while loading, silent success, alerts at once, group-only
                            message): each must be caught
pnpm helix scaffold:custom <Name> --reason "<why>" [--dir <path>]
                            scaffold a local [CUSTOM] component for a consuming app (governance header,
                            semantic tokens, accessible base, story with a play test) — refuses Helix names and overwrites
pnpm docs:token-exceptions  regenerate .ai/maps/component-token-exceptions.md from tokens.json
pnpm figma:story-order      read every component's prop order from the running Storybook's props table into
                            .ai/storybook-prop-order.json — the reference figma-map checks Figma's property order against
                            (not the contract's order, which Storybook doesn't follow)
pnpm docs:figma-map         regenerate .ai/maps/figma-map.md — prop → Figma property map for every component (auto-runs in pre-commit)
                            and .ai/maps/figma-map.json (machine-readable: each prop's Figma property, or codeOnly + why),
                            shown on every docs page as a "Code → Figma" table (Prop · Figma · Why — 🎨 … / 👾 Code only)
pnpm docs:manifest          regenerate contracts/manifest.json — the single index of every component
                            — and who uses whom: each entry's dependsOn / dependents (instance · slot from
                            figma.childProps · example in stories · composition in Pages/Patterns), subcomponents and
                            impact (every component a change can reach) — scripts/component-dependencies.ts
pnpm test:dependencies      tests for that graph, on the real repo (fails if manifest.json is stale)
pnpm check:impact           which components a change reaches: attributes what changed (code, component.* tokens, CSS on
                            its anatomy parts, the contract's props/anatomy/sizing/states — not status or prose) to
                            components and lists each one's impact from the manifest. --staged (pre-commit runs it,
                            warning only, never blocks) · --base <ref> for a branch · --json. verify:stable prints it too
pnpm test:impact            tests for it, with fake before/after sources (no git state needed)
pnpm docs:changelog         regenerate .ai/maps/changelog.json (git-ignored) from `git log`, shown in Storybook's Changelog page
pnpm docs:readme            sync component counts in README.md + the component lists in AGENTS.md and llms.txt
                            with contracts/manifest.json (auto-runs in pre-commit)
pnpm report:paints          CSS paint audit report
pnpm lint:ai                validate .ai/ directory structure
```

**Run `pnpm docs:token-exceptions` after every token or component change** — any time a token is added/edited
(`pnpm token:add` or a manual `tokens.json` edit) or a component's `component.*` tokens change, even if the
edit looks like it wouldn't affect the table. It's a generated file (see its own "do not hand-edit" section);
running the command is how it stays true, not an optional cleanup step. See `packages/tokens/CLAUDE.md` →
"Adding a token" step 8 for what counts as a real ✅ exception vs. a gap the table should keep surfacing.

**Run `pnpm docs:manifest` after adding/removing a component, contract, export, or story** —
`contracts/manifest.json` is the single consolidated index of every component (name, category, status,
contract/implementation/story paths, and what's actually exported from `packages/core/src/index.ts`),
generated from `contracts/components/*.json` cross-checked against the real index.ts exports and the
Storybook story files — never hand-edit it. Reach for it instead of globbing 20 contract files when you
need "what components exist and what state are they in" — it's also how a component/token/story change gets
checked for drift: a contract with no matching export, an export with no story, a missing `{Name}Props`
type, etc. all print as a `drift` entry the command surfaces directly, not something you have to notice
later in Storybook or a failed import. Treat a non-empty `drift` array the same way as a 🚩/🆕 row in
`component-token-exceptions.md` — a real gap to close, not a report to ignore.

`pnpm docs:readme` runs automatically in `.husky/pre-commit` (after `docs:token-exceptions`), so
README.md's component counts can't go stale in a commit — it only rewrites text wrapped in
`<!--helix:*-->` markers, never the surrounding prose. If it looks wrong after adding/removing a
component, run `pnpm docs:manifest` first — the README script trusts `contracts/manifest.json` as-is.

## Per-package context (load when working in that territory)

- `packages/tokens/CLAUDE.md`  — token pipeline, DTCG format, build steps
- `packages/core/CLAUDE.md`    — component anatomy, variant system, data-attributes, the `Icon` wrapper pattern
- `apps/storybook/CLAUDE.md`   — every story's title+description header rule, token-driven story pattern, Foundation structure

## Context files (read when task requires it)

- `.ai/maps/prop-map.md`               — canonical prop vocabulary + anti-synonyms
- `.ai/maps/patterns/`                 — design patterns (read the relevant .md before building that UI)
- `.ai/maps/archetypes/`               — one playbook per component family (overlays, feedback-status, form-selection,
  actions-navigation, text-input, data-display, layout, foundation): which member to pick, as a decision tree + X vs Y table + "don't use X, use Y". Every rule is
  tagged with its evidence; `[proposed]` ones are not approved by the owner yet, and a contract-backed rule wins
  over them. A contract's `archetype` field says its family; `gaps` lists names contracts cite that Helix doesn't
  have. Changing a contract's `neverUseFor` or adding a component means updating its family's playbook
  (`pnpm verify:archetypes`).
- `.ai/maps/component-token-exceptions.md` — every `component.*` token that skips `semantic.*` (primitive-direct
  or raw literal) + why. Update it whenever you add or edit a component token — see the file's own
  "Maintenance rule".
- `contracts/manifest.json`             — single generated index of every component (status, paths, real
  exports) — check here first when you need "what components exist" instead of globbing contracts.
- `.ai/maps/changelog.json`             — every commit, grouped by day, generated from `git log`, each
  tagged `major`/`minor`/`patch`/`other` by a **keyword heuristic** on the commit subject (this repo
  doesn't use conventional-commit prefixes, so there's no real semver signal to parse — treat the tag as a
  rough read, not authoritative; nothing here is published, so no real version number depends on it
  anyway). Rendered in Storybook's own "Changelog" page (`apps/storybook/stories/Changelog.stories.tsx`) —
  no separate CHANGELOG.md, no manual curation. **Not tracked by git** (it's derived from `git log`):
  rebuilt on `pnpm install`, when Storybook starts or builds, by `.husky/post-commit` after every
  commit and by `.husky/post-merge` after every `git pull` — which only rewrites the file, never commits.
  The tracked `CHANGELOG.md` twin is amended into each local commit by `.husky/post-commit`, and written into
  each pull request by `.github/workflows/changelog.yml` (its entry rides the squash merge — `git pull` the PR
  branch before pushing to it again, the job may have added a commit). Never re-add a hook that commits it: that's what
  produced a "Regenerate changelog" commit after every real one (108 of the first 273).
- `contracts/component.schema.json`    — JSON schema for component contracts
- `contracts/token-naming.schema.json` — JSON schema for the semantic token key grammar
  (`{role}[-interactive][-modifier][-state]`) — validates key structure/vocabulary only, not the
  relative light/dark-vs-siblings judgment call that `scripts/verify-token-naming.ts` still owns
- `docs/ADR/`                          — architecture decisions (read the ADR governing what you're touching).
  **`docs/ADR/*.md` is the only home for ADRs — never surface them in Storybook** (no `Decisions/*.mdx`
  page, no sidebar entry). This was tried once and reverted per explicit direction; don't reintroduce it.
- `docs/ADR/ADR-004-size-standard.md`   — canonical size scale for interactive controls and fields
- `.ai/memory/agnostic-lessons.md`     — lessons from previous sessions
- `.ai/skills/components-to-figma.md`, `.ai/skills/tokens-to-figma.md`, `.ai/skills/icons-to-figma.md` —
  **read all three, in full, before touching Figma for any component work.** They're the actual process
  contract: variable collections must exist first (`tokens-to-figma`), then icons (`icons-to-figma`), then
  the component (`components-to-figma` — mandatory `combineAsVariants` into one COMPONENT_SET, anatomy layer
  names matching `data-helix-part`, Phase 2.5 auto-layout rules). Skipping this produced loose unfused
  components, clipped doc text, and broken text alignment across 10 components in one session before it was
  caught — see `contracts/figma-sync.json`'s `contractDiscoveredLate2026-08-24` note for the full story.

## Storybook

**Metrics section** (owner's structure 2026-12-16) — every page about Helix's own numbers lives under `Metrics/`, in this
order: **Health** (Dashboard: the Health Score big — the average of Accessibility, Figma Alignment, AI Readability and
Component Status, equal weight; AI Speed is a time, shown on its card and chart but never averaged in (owner 2026-12-16) — the design system in numbers (components, semantic tokens by type), one card
per metric and a chart of each by day, month or year · Table: every metric Helix measures, then what the Health Score measures today) · **Usage** (Table, Graph) · **Status** (Table, Overview — status by day)
· **Accessibility** (Table, Graph) · **AI** last (Readability, Speed — Dashboard and a colored Timeline, Evals). One name per
metric, everywhere: **AI Speed** (the median time to first write — never "TTFW" as a label), **AI Readability**, **Figma
Alignment**, **Component Status**. Every daily value comes from `apps/storybook/stories/_shared/metrics-data.ts` (a day with no
new measurement keeps the day before's value, so a chart never disappears). A new metric goes into `METRICS` there (and
into `SCORED` if it is a % the Health Score averages); the order is
`storySort`'s `metrics` list in `.storybook/preview.tsx`.

Stories live co-located with components in `packages/core/src/components/`. Pattern stories in `apps/storybook/stories/`.
Dev server: `pnpm --filter @helixds/storybook dev` (http://localhost:6006).

## What NOT to do

- Don't define colors in `:root` — tokens are defined in `packages/tokens/src/tokens.json`
- Don't import from `@helixds/tokens` using `..` relative paths from inside packages/core
- Don't write hover styles as JS props — use `data-*` attributes and CSS
- Don't list yourself as co-author on commits (no Co-Authored-By trailers)
