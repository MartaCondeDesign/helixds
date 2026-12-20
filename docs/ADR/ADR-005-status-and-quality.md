# ADR-005 — Status and quality: computed status, metrics

**Date:** 2026-12-18 (merges the former ADR-018, ADR-020 and the status and metrics rules that lived in CLAUDE.md; each section keeps its own dates)
**Status:** Accepted

## Status

### Status is computed, never hand-edited

**Status is computed, never hand-edited** ([ADR-005 › Status](docs/ADR/ADR-005-status-and-quality.md)) —
`pnpm verify:stable` sets it: **draft** = the component exists and works, but one of the 8 automatic
criteria fails · **beta** = all 8 pass (contract, types, tokens, stories + axe, keyboard tests, AA
contrast in light and dark, reduced motion, eval), not in Figma yet or out of date there · **stable** =
beta + in Figma **and aligned with code**. Figma is the one manual step, done only when asked;
`contracts/figma-sync.json` records it — set the entry's `syncedCommit` to the commit you synced against.
The Figma column: ✓ aligned · ⚠ in Figma but tokens/CSS/props/anatomy changed since
(`scripts/figma-drift.ts`) · ✗ not in Figma · – not required (Layout components, ADR-004 › Figma). Changing a stable component drops it to beta until Figma is updated.
✓ also requires a passing **Figma audit** recorded in `figma-sync.json` (`scripts/figma/audit-component.js`:
every state, colors bound and matching code in light/dark, spacing bound, no spacer nodes, border always) —
see `.ai/skills/components-to-figma.md` → "Non-negotiable rules" and Phase 6.


> Was the former ADR-018 — Component status is computed: draft → beta → stable (merged here 2026-12-18).

**Date:** 2026-09-24
**Status:** Accepted
**Deciders:** Helix DS team

### Context

`status` in each contract was hand-set and had no written definition. In practice "stable" had come to
mean "modeled in Figma" — all 17 stable components were in Figma, 11 of the 13 drafts weren't — while
nothing checked accessibility, dark-mode contrast, keyboard behavior, or reduced motion. The first
automated run found real gaps in components marked stable (dark-mode contrast failures in 10 of them,
no keyboard tests anywhere).

### Decision

**Three statuses, computed by `pnpm verify:stable` — never hand-edited:**

| Status | Meaning |
|---|---|
| `draft` | The component exists and works, but at least one of criteria 1–8 fails. |
| `beta` | Criteria 1–8 all pass: built, in Storybook, tokens applied, accessible, tested. Not in Figma yet, or in Figma but out of date. |
| `stable` | Beta **and** in Figma **and aligned with code** — see "Figma (9)" below. |

(`deprecated` is the one status still set by hand, and the script leaves it alone.)

**The 8 automatic criteria** — all created as part of building a component, all checked by the script:

| # | Criterion | Checked by |
|---|---|---|
| 1 | **Contract complete** — a11y role/WCAG filled, no manifest drift | `contracts/manifest.json` |
| 2 | **Code matches contract** — every contract prop in `{Name}.types.ts` | `verify:types` |
| 3 | **Tokens resolved** — no 🆕/🚩 row for the component | `component-token-exceptions.md` |
| 4 | **Stories + a11y** — every variant/size value and authored state appears in its stories; axe (WCAG 2.2 AA) finds no violations in a real browser | test-runner + axe |
| 5 | **Keyboard tested** — every key in `a11y.keyboardNav` is exercised by a story `play` test, and all pass | test-runner |
| 6 | **Contrast AA** — no contrast violation in any story, in light **and** dark theme | test-runner + axe, both themes |
| 7 | **Reduced motion** — any Motion (JS) animation beyond `whileTap` press feedback sits inside `<MotionConfig reducedMotion="user">`; CSS motion is neutralized globally in `globals.css` | static check |
| 8 | **Eval** — a passing `evals/prompts/*.md` imports the component and checks its usage | `eval-lib` |

**Figma (9) is manual, on request** — building or updating a component in Figma is never part of the
automatic run. Whether Figma is still *aligned* is checked automatically, and has three states:

| Mark | State | Meaning |
|---|---|---|
| ✓ | `synced` | In Figma, and nothing visual changed in code since the last sync. |
| ⚠ | `drift` | In Figma, but its `component.*` tokens, the CSS of its anatomy parts, its visual props/types, or its contract's props/anatomy/sizing/states changed in code since the last sync. Needs updating, not building. |
| ✗ | `missing` | Not in Figma. |

Only `synced` counts toward `stable`: a stable component whose code changes drops back to beta until Figma
catches up. `scripts/figma-drift.ts` compares the component at its sync point against the working tree —
the sync point is `syncedCommit` in `contracts/figma-sync.json` (set it to the commit Figma was updated
against), or, for older entries without one, the last commit on `lastChecked`'s day. Behaviour-only changes
(`{Name}.tsx` logic, stories, docs, prose in the contract, non-visual props like event handlers or `aria-*`)
don't count. *(Added 2026-10-01: until then the Figma column was a plain yes/no, so a component kept showing
stable after its code had moved on — 16 of 19 components in Figma were out of date when this was added.)*

**How it runs:** `pnpm verify:stable` needs Storybook running (`pnpm sb`, or `--url`). It runs the
Storybook test-runner (`apps/storybook/.storybook/test-runner.ts`: every story's `play`, then axe in light
and dark), evaluates the 8 criteria per component, writes `contracts/stability.json`, rewrites each
contract's `status`, and regenerates the manifest. `--details` lists what each failing criterion is
missing; `--dry-run` writes nothing; `--skip-browser` reuses the last browser results. It's too slow for
the pre-commit hook — run it after any component change, before calling the change done.

**Creating a component includes creating what the criteria check:** a story per variant, size and
authored state; a keyboard `play` test per key in the contract's `keyboardNav` (using `userEvent` from
`@storybook/test`, e.g. `userEvent.keyboard('{Enter}')`, `userEvent.tab()`); `MotionConfig` around any
Motion animation; and an eval prompt. See ADR-001 › "A new component starts with its contract".

**Keyboard tests match keys by these snippets** (so a play test is found for each entry):
`{Enter}`, `[Space]`, `{Escape}`, `userEvent.tab(`, `{ArrowUp}`/`{ArrowDown}`/`{ArrowLeft}`/`{ArrowRight}`,
`{Home}`, `{End}`. A `keyboardNav` entry naming no key (e.g. Menu's "handled by the consumer's trigger")
needs no test.

### Consequences

- **Positive:** status means the same thing for everyone and can't drift from reality — a component that
  regresses (a dark-mode contrast break, a failing keyboard test) drops back to draft on the next run.
- **Positive:** accessibility is measured, in both themes, in a real browser — not assumed.
- **Negative:** on adoption almost every component dropped to draft (29 of 30), mostly for missing
  keyboard tests and evals; those are real gaps being closed, not a regression.
- **Negative:** needs a running Storybook and a Playwright Chromium (`npx playwright install chromium`),
  so it can't run in the pre-commit hook.

## Metrics

### Human review never counts in any score

**Human review never counts in any score.** `a11y.humanReview` (and any other review by a person) is
recorded and shown, but never averaged into a component's score, the Accessibility score, Design System
Health or the stability status. Only automatic checks are scored.

### Metrics section in Storybook

**Metrics section** (owner's structure 2026-12-16) — every page about Helix's own numbers lives under `Metrics/`, in this
order: **Health** (Dashboard: the Health Score big — the average of Accessibility, Figma Alignment, AI Readability,
Component Status and Prop Consistency (owner 2026-12-20), equal weight; AI Speed is a time, shown on its card and chart but never averaged in (owner 2026-12-16) — the design system in numbers (components, semantic tokens by type), one card
per metric and a chart of each by day, month or year · Table: every metric Helix measures, then what the Health Score measures today) · **Usage** (Table, Graph) · **Props** (every prop name across the catalogue, By name and By component, with its type and enum discordances: `pnpm analyze:props`) · **Status** (Table, Overview — status by day)
· **Accessibility** (Table, Graph) · **AI** last (Readability, Speed — Dashboard and a colored Timeline, Evals). One name per
metric, everywhere: **AI Speed** (the median time to first write — never "TTFW" as a label), **AI Readability**, **Figma
Alignment**, **Component Status**, **Prop Consistency**. Every daily value comes from `apps/storybook/stories/_shared/metrics-data.ts` (a day with no
new measurement keeps the day before's value, so a chart never disappears). A new metric goes into `METRICS` there (and
into `SCORED` if it is a % the Health Score averages); the order is
`storySort`'s `metrics` list in `.storybook/preview.tsx`.

> Was the former ADR-020 — Quality observability is a derived, evidence-linked report (merged here 2026-12-18).

**Date:** 2026-10-03  
**Status:** Accepted

### Context

Helix already produces several useful quality signals: agent eval runs, component stability, contracts,
token validation, and Figma-sync records. They live in separate files and commands, so a contributor
cannot readily answer what changed, what evidence motivated it, or whether the intended failure rate fell.

### Decision

Add a dependency-free `pnpm quality` CLI that derives a single snapshot from existing sources. Helix is an
**adapter**, not the internal data model: the portable snapshot contract lives at
`quality/snapshot.schema.json`, and any design system can supply a conforming JSON snapshot with
`--input`. It has four
responsibilities:

- report component stability, Figma alignment, token inventory, and agent-eval reliability;
- show a weekly (rolling 7-day) subset rather than inventing historical data;
- store human-authored improvement records in `quality/changes.json`, each linked to an area, evidence,
  change, expected metric, and status;
- export the same snapshot as JSON or a self-contained HTML report for sharing.

The CLI does not alter system rules or accept an LLM recommendation automatically. Conversation-derived
observations must be anonymised, recorded as evidence by a human, and reviewed before becoming a rule,
token, contract, component, or deterministic check.

`quality/reports/` is generated and ignored. `quality/changes.json` is reviewed source data: it records
decisions, not raw agent conversations or generated code.

### Consequences

- The report can show only evidence that has been recorded. Missing eval runs or feedback are reported as
  unavailable, never converted into a misleading score.
- The dashboard/UI can be built later against the portable snapshot contract; it does not need to duplicate
  aggregation logic or know Helix's directory structure.
- Existing validation scripts remain their own source of truth. This command aggregates them; it does not
  replace CI gates.

### Amendment 2026-12-15 — Agent time: TTFW is the key speed metric

#### Context

Building a component with an agent is slow, and the existing signals say *what* agents get wrong
(`pnpm eval:report`, `pnpm eval:traces`) but not *where their time goes*. Nathan Curtis, timing spec-first
component authoring session by session, found agents spend 3–6 minutes re-reading the same rules before
writing anything — writing is cheap once context is primed; priming is the cost.

#### Decision

**TTFW — time to first write — is the key metric for how fast an agent builds a Helix component.** It is the
active agent time from the prompt to the first file written: everything the agent reads, searches and thinks
through before it starts (the *priming*). Waits for the human are not counted.

`pnpm eval:timeline` measures it from the Claude Code transcripts on the machine (`~/.claude/projects/`) —
tool names, paths, commands, timing and pass/fail only, never tool output — and draws one row per component
build in four lanes:

| Lane | What it shows |
|------|---------------|
| Priming | every read before the first write, shaped by kind: skills & rules · references & ADRs · schema types · tokens · contracts · conventions · existing code |
| Writes | each file written (`W`) or corrected (`F`); the gaps with no tool running, split into *drafting* (the model writes a file's whole content before the call that saves it, so that time sits just before each write) and *thinking* |
| Checks · Figma | every validation (verify, lint, a11y, tests, hooks) and Figma call, ✓ or ✗ |
| Output review | what it re-reads after writing |

```
pnpm eval:timeline --match helix --components   # chart: evals/traces/timeline/index.html (git-ignored)
pnpm eval:timeline --match helix --explain <Name>   # why one build took so long
```

Besides TTFW, each build reports response time, reads before the first write, failed checks, files edited
again and again, and files read more than once.

#### How it is used

- **A change to what agents load** — CLAUDE.md, skills, contracts, the MCP tools, how context is split — is
  judged by whether it lowers TTFW without raising failed checks. Measure before, change, measure after.
- **Loud, exact errors make failures cheap**: a failed check that names the file, the rule and the fix costs
  one correction (`F1`); a vague one costs several. Repeated corrections of the same file point to a rule that
  isn't clear.
- What the timeline shows is evidence for `evals/error-analysis.md` (step 1 of the eval loop), recorded by a
  human, like every other observation in this ADR. Per-component times are not recorded here: they are
  regenerated from the transcripts whenever needed.

#### Limits

- Only sessions run on that machine are measured; cloud sessions keep their transcripts elsewhere.
- Durations are agent time: long-running calls (a dev server) count at most 5 minutes; waits for the person are
  cut (between prompts, questions, permission prompts, and any stretch over 15 s with nothing running).
- An "error" is a failed automatic check during the build, not a judgement on the final design.
