# ADR-004 — Naming and Figma: props, packages, Figma properties and pages

**Date:** 2026-12-18 (merges the former ADR-022 and the Figma rules that lived in CLAUDE.md; each section keeps its own dates)
**Status:** Accepted

## Prop vocabulary

**Prop vocabulary** — canonical names in `.ai/maps/prop-map.md`. Anti-synonyms are invalid.

## Naming

> Was the former ADR-022 — Naming: props, packages and Figma properties (merged here 2026-12-18).

**Date:** 2026-10-06
**Status:** Accepted
Merged 2026-12-05: absorbs the former ADR-023 (package scope). The concrete prop names live in `.ai/maps/prop-map.md`.

### Context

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

### Decision

1. **A name follows what agents already reach for**, unless there is a strong reason to differ. `bare` eval
   answers are the evidence; a name agents already use is one less thing every guide has to correct.
2. **Props.** One canonical name per concept, with its anti-synonyms, in `.ai/maps/prop-map.md` — the single
   source. Contracts, types, the lint plugin (`helix/prop-vocabulary`, auto-fix), `verify:props` and the MCP
   all read it. Changing a name there is owner-gated (CLAUDE.md › Governance). Applied so far: `onClick`
   (not `onPress`), `isLoading` (not `loading`); an authored *state* keeps its descriptive name ("loading").
3. **Packages.** Every package is published under the **`@helixds`** scope — `@helix` and `helix` are taken on
   npm, so this is the closest available name. The components are **`@helixds/react`**, keeping `react`, the
   part agents get right most often. Former names (`@helix-ds/core`, `@helix/react`) are look-alikes
   `helix/import-source` reports and auto-fixes. The token prefix (`--helix-`) and data prefix (`data-helix-`)
   don't change: they are part of the design, not of the package name.
4. **Figma.** A Figma component property has the same name as its code prop, shown the same way ("Figma properties = code props,
   exactly", below). The conversion rules by prop type are `contracts/figma-conversion.json`
   (`.ai/maps/figma-conversion.md`); the per-component code-vs-Figma listing is `.ai/maps/figma-map.md`.

### Consequences

- A rename moves everything together: contracts, types, implementations, docs, stories, prop-map, the lint
  plugin data, the MCP, eval prompts and Figma properties.
- Saved eval answers are rescored against the current names.
- `bare` answers rarely guess `@helixds`, so `bare` keeps failing its import until Helix is published and
  models learn the name — traded for a name that can actually ship.

## Figma

### Figma properties = code props, exactly

**Figma properties = code props, exactly** (owner's decision 2026-10-20). Every prop a designer can see has a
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

### One prop order, in Storybook and in Figma

**One prop order, in Storybook and in Figma — every time a component is created or its props change**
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

### Alphabetical component order: Storybook and Figma match

**Alphabetical component order — Storybook and Figma match.** Components are listed alphabetically
(English, case-insensitive) in Storybook's Components and Layout sections (`storySort` in
`apps/storybook/.storybook/preview.tsx`) **and** as Figma pages: `🌁 Cover · 📖 About Helix · - · ✨ Icons · - · --- COMPONENTS ·` every core
component A→Z. Pages are found by their name without the emoji before it (`✨ Icons` is the Icons page). A new component's Figma page is inserted at its alphabetical position, never appended at the
end. Stories inside one component keep their file order.

### Layout and Pages are not built in Figma, for now

**Nothing from Storybook's Layout or Pages sections is built in Figma — for now** (owner decision
2026-10-21). AppShell, PageHeader, SideNav, TopBar and the page stories (Dashboard, Form, Data analytics…)
stay in code and Storybook only. `pnpm verify:stable` marks Layout components' Figma column `–` (not
required), so they reach stable on the 8 automatic criteria alone.

### A Figma component page: one doc card

**A Figma component page shows the component once, in one doc card** (owner's layout 2026-10-22): a white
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
