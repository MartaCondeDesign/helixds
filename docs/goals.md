# Helix goals

Set by Marta (the design-system owner) on 2026-12-22. Each outcome is tied to a metric Helix already measures,
so progress is read from `pnpm helix dashboard` and Storybook's Metrics section, not estimated. Changing a goal
or a target is the owner's decision (CLAUDE.md › Governance).

## Purpose

An AI agent builds interfaces with Helix without guessing, and gets them right on the first try, the same as
someone on the team would.

## Outcomes

| # | Outcome | Metric | Baseline (2026-12-22) | Target |
|---|---|---|---|---|
| 1 | Agents use Helix correctly | Agent reliability (evals, `pnpm eval:report`) | Not measured: 0 runs since the last breaking change | First, 5+ tasks measured, 3+ of them screens. Then ≥ 90% of answers compile and invent no prop |
| 2 | Figma reflects the code | Figma alignment (`pnpm verify:stable`) | 68%: 9 components out of date, 3 not in Figma | 100% of the components modelled in Figma |
| 3 | Components are ready | Components `stable` (`pnpm verify:stable`) | 29 of 41 (the other 12 wait only on Figma) | 41 of 41, reached through outcome 2 |
| 4 | Building is fast | Median TTFW (`pnpm eval:speed`) | 98 s in Figma, 88 s in code | Stays under 2 min |
| 5 | Nobody is left out | Accessibility (`pnpm a11y`) | 100% | Stays at 100% |

## Priorities, in order

1. **Measure agent reliability.** It is the only Health Score signal with no data.
2. **A deprecation process**: the one area missing in the AI-Ready Roadmap assessment
   ([ai-ready-roadmap-assessment.md](ai-ready-roadmap-assessment.md) › Deprecation).
3. **Bring the 9 out-of-date components up to date in Figma.** Figma is touched only when the owner asks
   (CLAUDE.md › Governance 4).

## For agents

When a choice isn't covered by a contract, an ADR or a pattern, prefer the option that serves these outcomes,
and say which one. A goal never overrides a contract or an ADR, and never lets an agent pick a token or a
Figma property on its own: those stay the owner's call.
