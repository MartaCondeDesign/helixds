# ADR-022 — Naming: props, packages and Figma properties

**Date:** 2026-10-06
**Status:** Accepted
Merged 2026-12-05: absorbs ADR-023 (package scope). The concrete prop names live in `.ai/maps/prop-map.md`.

## Context

An agent that builds with Helix writes the names it expects a design system to have. The `bare` level of the
eval context ladder (`evals/ladder.json`) measures exactly that: the agent gets Helix's name and nothing else.
Across 35 `bare` answers, the errors that broke code were names, not logic:

| What the agent wrote | Helix's name then | Times (agent / Helix) |
|---|---|---|
| `onClick` | `onPress` | 12 / 3 |
| `isLoading` | `loading` | 6 / 2 |
| `@helix/react`, `@helix/components`, `@helix-ds/react`… | `@helix-ds/core` | 28 / 0 |

Every answer with one of these names had the right intent and the wrong name — and a wrong import fails the
build whatever else is right. Near-misses that did not hold up (`type`, `name` are native attributes Helix
passes through; `invalid`, `variant`, `label` were used more than their synonyms) kept their Helix names.

## Decision

1. **A name follows what agents already reach for**, unless there is a strong reason to differ. `bare` eval
   answers are the evidence; a name agents already use is one less thing every guide has to correct.
2. **Props.** One canonical name per concept, with its anti-synonyms, in `.ai/maps/prop-map.md` — the single
   source. Contracts, types, the lint plugin (`helix/prop-vocabulary`, auto-fix), `verify:props` and the MCP
   all read it. Changing a name there is owner-gated (root CLAUDE.md rule 13). Applied so far: `onClick`
   (not `onPress`), `isLoading` (not `loading`); an authored *state* keeps its descriptive name ("loading").
3. **Packages.** Every package is published under the **`@helixds`** scope — `@helix` and `helix` are taken on
   npm, so this is the closest available name. The components are **`@helixds/react`**, keeping `react`, the
   part agents get right most often. Former names (`@helix-ds/core`, `@helix/react`) are look-alikes
   `helix/import-source` reports and auto-fixes. The token prefix (`--helix-`) and data prefix (`data-helix-`)
   don't change: they are part of the design, not of the package name.
4. **Figma.** A Figma component property has the same name as its code prop, shown the same way (root CLAUDE.md
   rule 16). The conversion rules by prop type are `contracts/figma-conversion.json`
   (`.ai/maps/figma-conversion.md`); the per-component code-vs-Figma listing is `.ai/maps/figma-map.md`.

## Consequences

- A rename moves everything together: contracts, types, implementations, docs, stories, prop-map, the lint
  plugin data, the MCP, eval prompts and Figma properties.
- Saved eval answers are rescored against the current names.
- `bare` answers rarely guess `@helixds`, so `bare` keeps failing its import until Helix is published and
  models learn the name — traded for a name that can actually ship.
