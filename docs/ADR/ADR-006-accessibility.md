# ADR-006 — Accessibility: AA contrast, disabled, every check before done

**Date:** 2026-12-18 (merges the accessibility rules that lived in CLAUDE.md; each section keeps its own dates)
**Status:** Accepted

## Context

Accessibility rules lived only in CLAUDE.md. They are system decisions, so they live here; the checks that enforce them are `pnpm a11y all {Name}`, the Storybook test runner (`apps/storybook/.storybook/test-runner.ts`) and `pnpm verify:stable` (ADR-005 › Status).

## Decision

### Every text and icon color passes WCAG 2.2 AA, in light and dark

**Every new or edited text/icon color token must pass WCAG 2.2 AA color contrast** — 4.5:1 for normal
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

### A new or changed component passes every accessibility check before it is done

**A new or changed component must pass every accessibility check (`pnpm a11y all {Name}`) before it's
done.** If anything fails — when creating it, or when it's attached/published — say so plainly: which check,
which story and element, why it fails (WCAG criterion), and the options to make it pass (per CLAUDE.md › Governance, with
the tokens to choose from). Don't publish it silently as if it passed.
