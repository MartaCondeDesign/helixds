# Helix DS — Agent Contract

Helix is an AI-ready design system built on native HTML elements, Tailwind CSS v4, and Tabler Icons.
Scope: `@helixds`. Token prefix: `--helix-`. Data prefix: `data-helix-`.

## Stack

| Layer     | Choice                              |
|-----------|-------------------------------------|
| Base      | Native HTML elements + hand-written WAI-ARIA (see [ADR-001 › Native HTML](docs/ADR/ADR-001-component-foundation.md)) |
| Styling   | Tailwind CSS v4 — config in CSS     |
| Icons     | @tabler/icons-react                 |
| Tokens    | DTCG 2025.10 JSON (`pnpm verify:dtcg`, official schema) → CSS vars + Tailwind @theme |
| Runtime   | React 19, TypeScript strict         |
| Monorepo  | pnpm workspaces                     |

## Governance: what the owner decides and what Claude does

Marta (the design-system owner) decides what Helix is; Claude proposes, builds and checks. Every design rule lives in
an ADR (index below); this file only says who decides what and how Claude works.

1. **Tokens are the owner's choice.** A fix only ever swaps in tokens that already exist in `tokens.json`. Before
   changing anything, present the candidate tokens (2–3 when there are), what each one does, and why one is the better
   option, then wait for the owner to pick. Never pick a token yourself, never write a raw px/hex/weight, never create a
   new token without asking first.
2. **What Helix IS changes only with the owner's ok.** `tokens.json` (and `tokens.dark.json`, the resolver), a contract,
   `prop-map.md` and the Figma conversion standard (`contracts/figma-conversion.json`): `scripts/claude-owner-gate-hook.mjs`
   asks the owner before any edit. When it asks, the options and your recommendation must already be in the conversation,
   so the owner approves a choice, not a surprise.
3. **Figma properties are the owner's call, asked once.** `scripts/claude-figma-props-hook.mjs` stops any Figma script that
   adds, renames or deletes a property, combines variants or renames a variant. Before Figma work that changes properties,
   write the whole plan to `.ai/figma-batch.json` (`{ components, changes, expiresAt }`, git-ignored): the owner is asked
   once with it; until `expiresAt` those components run without asking. A component outside the plan still asks.
4. **Figma is touched only when the owner asks.** It is the one manual step of a component's status (ADR-005 › Status).
5. **Read the contract before touching a component**: it defines what the component IS (`pnpm helix brief <Name>`).
6. **The contract wins.** Figma is reference only; when Figma and a contract differ, the contract is right.
7. **Never hide a failure.** A new or changed component runs `pnpm a11y all {Name}` (ADR-006). If anything fails, say so
   plainly: which check, which story and element, why (WCAG criterion), and the options to make it pass, with the tokens to
   choose from (rule 1). Don't publish it as if it passed.
8. **Status and scores are computed, never hand-edited.** `pnpm verify:stable` sets a component's status; a person's
   review is shown but never scored (ADR-005).
9. **Commits:** don't list yourself as co-author (no Co-Authored-By trailers).

## Where each rule lives

The seven principles behind these rules, and which wins when two clash: [docs/principles.md](docs/principles.md).

| Topic | ADR |
|---|---|
| Native HTML base, no `<div>` for layout, component hierarchy, a contract first, hover in CSS, charts, Web Components | [ADR-001](docs/ADR/ADR-001-component-foundation.md) |
| Token policy (color, radius, spacing, off-scale distances, groups, field sizes, min/max, shadow, show/hide parts, border always, disabled), where tokens live, status icon colors, sizes, elevation, motion, icons | [ADR-002](docs/ADR/ADR-002-tokens-and-visual-foundations.md) |
| AI context: `.ai/` as the canonical source | [ADR-003](docs/ADR/ADR-003-ai-context.md) |
| Prop vocabulary, naming, Figma properties = code props, one prop order, alphabetical order, Layout not in Figma, the Figma doc card | [ADR-004](docs/ADR/ADR-004-naming-and-figma.md) |
| Computed status (draft, beta, stable), quality metrics, human review, Storybook's Metrics section | [ADR-005](docs/ADR/ADR-005-status-and-quality.md) |
| Accessibility: AA contrast in light and dark, disabled exempt, every check before done | [ADR-006](docs/ADR/ADR-006-accessibility.md) |

`docs/ADR/` is for system-wide decisions only: a component's own choices go in its contract's `rationale`.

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
pnpm figma:images <Name>    (Storybook running) a part code draws on a <canvas> (Chart, spec `images`) as one PNG per Figma
                            variant → .ai/figma-images/{Name}/ (git-ignored, ~40 s for Chart's 347). figma:build draws
                            that part as an image fill; after the build, `--batches <result.json>` gives the layers to
                            fill 60 at a time for the Figma MCP's upload_assets, `--post <batch> <urls.json>` sends them
                            (owner 2026-12-26: a picture doesn't follow dark mode)
pnpm figma:build <Name>     the use_figma script that builds the whole new set from the blueprint + figma-map: page,
                            variants, bindings, other Helix components as instances, one combineAsVariants, properties,
                            Propstar table, doc card, and the Phase 6 audit at the end. Prints the plan, its gaps and what
                            the audit finds on a fake Figma first (--out file.js; a set over 50 000 characters comes as
                            file-1.js, file-2.js…, run in order). --audit prints the audit alone, for after a fix.
                            `pnpm test:figma-build` runs it on the fake Figma
pnpm figma:rehearse         what the Figma builder can draw today, for every core component: spec → blueprint → plan →
                            the whole script on the fake Figma. ✓ ready · ⚠ gaps (fix the builder or spec BEFORE a build) ·
                            ✗ fails · no blueprint / no spec, and each one's time against the owner's 5-minute goal
                            (scripts/figma/estimate.ts: calls × the recorded seconds per Figma call, or a build by hand)
                            with its gaps by KIND, each with the same fix for every component (--only <Name> prints it;
                            figma:build prints it first). Writes .ai/maps/figma-builder-coverage.json and the table in
                            components-to-figma.md (pre-commit, ~3 s). --blueprint re-measures first (Storybook running)
pnpm figma:spec <Name>      a new Figma spec (scripts/figma/expected-styles.ts) from the contract and figma-map: every VARIANT
                            as an axis, the Figma states, args, blueprintArgs that render every optional part, the anatomy's
                            parts. --check (pre-commit): every spec walks its component's Figma VARIANTs with every value;
                            known gaps live in scripts/figma/spec.ts KNOWN, each with its reason
pnpm figma:diff             what changed in Figma between two property snapshots (.ai/figma-props.json), each change
                            graded (major: breaks instances, a property/value removed or renamed, a component recreated ·
                            minor: added · patch: order) and against the contract (now matches / no longer matches /
                            still differs / not in the contract). HEAD → working tree by default; --staged (pre-commit,
                            warns only), --base <ref>, --file <read.json> (a fresh read before writing it), --strict.
                            `pnpm figma:snapshot` prints it after every write. `pnpm test:figma-diff` tests it
pnpm verify:dtcg            validate packages/tokens/src/tokens.json against the official DTCG 2025.10 JSON Schema
                            (vendored in packages/tokens/schemas/) — values in their standard shape ({ value, unit },
                            color objects…), converted only by packages/tokens/src/dtcg.mjs — plus tokens.dark.json and
                            helix.resolver.json (the 2025.10 Resolver: light/dark themes), resolving each theme and
                            checking every alias reaches a token of its type. Runs in pre-commit
pnpm verify:contract        validate a contract's own structure against component.schema.json + prop-map
                            (schema/naming only — does NOT read the implementation; see verify:types for that).
                            A reserved prop name (prop-map.md › Reserved names: key, ref, title, hidden, aria-label…)
                            fails it and blocks the commit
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
                            CI checks it's current. min/max sizes and distances above 128px (ADR-002) are listed apart as allowed
pnpm verify:field-sizes     Input, Textarea, Select and MultiSelect (pattern form-field) share one size set — today m only,
                            no size prop; one field with more sizes fails it. Runs in pre-commit
pnpm verify:spacing-split   ADR-002 › Token architecture "Off-scale distances": no padding or gap adds spacing tokens in one box. Pre-commit
pnpm verify:no-dashes       no em dash (—) or en dash (–) as a separator in any text Storybook shows (stories, .doc.ts,
                            .types.ts JSDoc); colon, comma or parentheses instead (owner 2026-12-16). Runs in pre-commit
pnpm verify:changesets      a breaking change ships with its migration note: every **Breaking:** changeset has a
                            **Migration:** (before → after), and a prop removed or renamed in a published package's
                            *.types.ts needs a changeset that names it (.changeset/README.md › Breaking changes).
                            --staged in pre-commit, --base in CI. The root CHANGELOG.md has one section per version
                            published on npm (from the release tags) with its Migration notes. `pnpm test:changesets`
pnpm generate:types <Name>  scaffold {Name}.types.ts from an approved, props-filled contract
                            (--dry-run prints instead of writing; refuses to overwrite an existing file)
pnpm verify:stable          compute every component's status (draft/beta/stable) from the 8 criteria in
                            ADR-005 › Status — needs Storybook running; --details lists what's missing.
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
                            asks the design-system owner to approve it (Governance 2 as a gate, not just a sentence)
pnpm test:owner-gate-hook   test that Claude Code owner-gate hook
                            scripts/claude-figma-props-hook.mjs (PreToolUse on the Figma MCP's use_figma) stops any Figma
                            script that adds, renames or deletes a component property, combines variants or renames a
                            variant, and asks the owner with that component's code-vs-Figma table from figma-map.md
                            (every code prop, the Figma property it must be, what Figma has, order, Figma-only extras) —
                            ADR-004's naming is approved by the owner, never chosen by the agent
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
                            first write) is the key speed metric (ADR-005 › Metrics). --match helix --components: one row per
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
                            helix_get_pattern, helix_get_archetype, helix_check_accessibility (axe-core on a URL, local, no account;
                            needs Playwright's Chromium or Chrome). Same data as `pnpm helix` (scripts/helix-query-lib.ts)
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
pnpm a11y:pages             (Storybook running) axe-core on the stories `pnpm a11y` skips: Pages/ (WCAG 2.2 AA + page
                            rules: landmarks, one h1, heading order; light and dark) blocks, documentation (Foundation,
                            Metrics, Assets, Patterns…) warns. Local, no account (docs/tools/axe-mcp/README.md). Runs in CI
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
  (`{role}[.interactive][.modifier][.state]`, a dot between levels) — validates key structure/vocabulary only, not the
  relative light/dark-vs-siblings judgment call that `scripts/verify-token-naming.ts` still owns
- `docs/ADR/`                          — the design system's rules, six ADRs (index above): read the one governing what you touch.
  **`docs/ADR/*.md` is the only home for ADRs — never surface them in Storybook** (no `Decisions/*.mdx`
  page, no sidebar entry). This was tried once and reverted per explicit direction; don't reintroduce it.
- `.ai/memory/agnostic-lessons.md`     — lessons from previous sessions
- `.ai/skills/components-to-figma.md`, `.ai/skills/tokens-to-figma.md`, `.ai/skills/icons-to-figma.md` —
  **read all three, in full, before touching Figma for any component work.** They're the actual process
  contract: variable collections must exist first (`tokens-to-figma`), then icons (`icons-to-figma`), then
  the component (`components-to-figma` — mandatory `combineAsVariants` into one COMPONENT_SET, anatomy layer
  names matching `data-helix-part`, Phase 2.5 auto-layout rules). Skipping this produced loose unfused
  components, clipped doc text, and broken text alignment across 10 components in one session before it was
  caught — see `contracts/figma-sync.json`'s `contractDiscoveredLate2026-08-24` note for the full story.

## Storybook

The Metrics section's structure: ADR-005 › Metrics.

Stories live co-located with components in `packages/core/src/components/`. Pattern stories in `apps/storybook/stories/`.
Dev server: `pnpm --filter @helixds/storybook dev` (http://localhost:6006).
