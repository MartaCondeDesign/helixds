# ADR-020 — Quality observability is a derived, evidence-linked report

**Date:** 2026-10-03  
**Status:** Accepted

## Context

Helix already produces several useful quality signals: agent eval runs, component stability, contracts,
token validation, and Figma-sync records. They live in separate files and commands, so a contributor
cannot readily answer what changed, what evidence motivated it, or whether the intended failure rate fell.

## Decision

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

## Consequences

- The report can show only evidence that has been recorded. Missing eval runs or feedback are reported as
  unavailable, never converted into a misleading score.
- The dashboard/UI can be built later against the portable snapshot contract; it does not need to duplicate
  aggregation logic or know Helix's directory structure.
- Existing validation scripts remain their own source of truth. This command aggregates them; it does not
  replace CI gates.

## Amendment 2026-12-15 — Agent time: TTFW is the key speed metric

### Context

Building a component with an agent is slow, and the existing signals say *what* agents get wrong
(`pnpm eval:report`, `pnpm eval:traces`) but not *where their time goes*. Nathan Curtis, timing spec-first
component authoring session by session, found agents spend 3–6 minutes re-reading the same rules before
writing anything — writing is cheap once context is primed; priming is the cost.

### Decision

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

### How it is used

- **A change to what agents load** — CLAUDE.md, skills, contracts, the MCP tools, how context is split — is
  judged by whether it lowers TTFW without raising failed checks. Measure before, change, measure after.
- **Loud, exact errors make failures cheap**: a failed check that names the file, the rule and the fix costs
  one correction (`F1`); a vague one costs several. Repeated corrections of the same file point to a rule that
  isn't clear.
- What the timeline shows is evidence for `evals/error-analysis.md` (step 1 of the eval loop), recorded by a
  human, like every other observation in this ADR. Per-component times are not recorded here: they are
  regenerated from the transcripts whenever needed.

### Limits

- Only sessions run on that machine are measured; cloud sessions keep their transcripts elsewhere.
- Durations are agent time: long-running calls (a dev server) count at most 5 minutes; waits for the person are
  cut (between prompts, questions, permission prompts, and any stretch over 15 s with nothing running).
- An "error" is a failed automatic check during the build, not a judgement on the final design.
