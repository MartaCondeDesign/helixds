# ADR-001 — Component foundation: native HTML, contracts, charts, Web Components

**Date:** 2026-12-18 (merges the former ADR-001, ADR-015, ADR-021 and the component rules that lived in CLAUDE.md; each section keeps its own dates)
**Status:** Accepted

## Rules

### No `<div>` for layout

**Never add `<div>` for layout** — use the layout components in `packages/core/src/layout/`.

### Component hierarchy

**Component hierarchy** — Helix core wraps a native HTML element directly (`<button>`, `<select>`, `<input>`, ...) and adds ARIA by hand where the native element doesn't already cover it. Components with **no native equivalent** (Modal, Popover, Menu, Tabs, Tooltip, ...) need an explicit primitive choice before implementation, recorded in their contract's `rationale` (what was chosen, the alternatives rejected and why) — never a per-component ADR; `docs/ADR/` is for system-wide decisions only (owner's decision 2026-12-05). See [ADR-001 › Native HTML](docs/ADR/ADR-001-component-foundation.md).

### A new component starts with its contract

**New component requires a contract** — create `contracts/components/{Name}.json` first (with its `archetype`;
if that family has a playbook in `.ai/maps/archetypes/`, add the component to it), then the
implementation, then run `pnpm docs:manifest` (see below) so `contracts/manifest.json` picks it up.
Building it also means creating everything the stability criteria check ([ADR-005 › Status](docs/ADR/ADR-005-status-and-quality.md)):
a story per variant, size and authored state; a keyboard `play` test per key in `a11y.keyboardNav`;
`<MotionConfig reducedMotion="user">` around any Motion animation; an eval prompt. Then run
`pnpm verify:stable --only {Name}` — the browser tests of that component only, ~1 min (owner's decision
2026-12-15: the full run, ~20 min over every component, is for a pull request, not for each component).

### Hover and states in CSS

Don't write hover styles as JS props: use `data-*` attributes and CSS.

## Native HTML

> Was the former ADR-001 — Native HTML elements as the primitive layer (merged here 2026-12-18).

**Date:** 2026-08-21
**Status:** Accepted
**Deciders:** Helix DS team

### Context

The original version of this ADR (2026-08-18) decided to build on shadcn/ui (Radix UI primitives,
copy-to-project model). That decision was never carried out: no shadcn primitive was ever installed,
and every component (Button, Input, Select, Checkbox, Switch, RadioGroup, etc.) was implemented directly
on native HTML elements with hand-written ARIA. This revision replaces the original decision with the
approach actually in use.

### Decision

Build Helix components directly on **native HTML elements** (`<button>`, `<select>`,
`<input type="checkbox">`, `<input type="radio">`, etc.), adding WAI-ARIA attributes by hand only where
the native element doesn't already cover the interaction (e.g. `aria-describedby`, `aria-invalid`,
`role="alert"`).

Rationale:
- **No primitive dependency to own or update:** nothing to audit, cherry-pick, or keep in sync with an external library.
- **Native elements are accessible by default:** `<select>`, `<input type="checkbox">`, `<input type="radio">`, `<button>` ship with correct keyboard handling, focus management, and screen-reader semantics — no library needed for these.
- **Simplicity:** one less abstraction layer between markup and styling; `data-helix-part` attributes attach directly to the real DOM node.

**Scope limit:** this decision covers components that have a native HTML equivalent. Components with
**no native equivalent** — Dialog, Popover, Menu, Combobox, Tooltip, and similar — are out of scope here.
Hand-rolling keyboard/focus/ARIA for those patterns is high-risk; each one needs
its primitive choice — what was chosen, the alternatives rejected and why — written in its contract's `rationale` before implementation (owner's decision 2026-12-05: no per-component ADRs; component decisions live in contracts).

`Button` no longer depends on `@radix-ui/react-slot`; it always renders a real `<button>`. The polymorphic
`asChild` prop (rendering Button as a link via Radix Slot) was removed — link-styled controls should use a
plain `<a>` styled separately rather than a native-element wrapper trying to render as two different tags.

### Consequences

- **Positive:** zero external primitive dependency to install, audit, or upgrade.
- **Positive:** full control over markup — no fighting a library's DOM structure to attach `data-helix-part`.
- **Negative:** ARIA correctness for every component is entirely the DS team's responsibility — no upstream WAI-ARIA-pattern guarantee.
- **Negative:** each new component needs someone who knows the relevant ARIA pattern; mistakes ship silently unless caught in review or accessibility testing.
- **Mitigation:** accessibility review (manual + automated, e.g. axe) is required before any component contract is marked stable. Non-native-equivalent components require its primitive choice — what was chosen, the alternatives rejected and why — written in its contract's `rationale` before implementation.

### Contracts affected

All component contracts in `contracts/components/` — this revision replaces the shadcn/ui foundation
assumption made in the original version of this ADR.

## Charts

> Was the former ADR-021 — Data Analytics charts use Apache ECharts through Helix (merged here 2026-12-18).

> Package names updated to the `@helixds` npm scope (ADR-004 › Naming, 2026-10-07); this ADR was written when they were `@helix-ds/…`.

**Date:** 2026-10-03  
**Status:** Accepted

### Decision

`Chart` is a first-class `data-analytics` component in `@helixds/react`. It is the sole supported renderer
for data visualisations and is implemented with Apache ECharts under Apache License 2.0. Consumers select a
Helix `variant`; they do not import ECharts or pass raw ECharts options: `line`, `bar`, `stacked-bar`,
`donut`, or `timeline`.

The component resolves computed Helix CSS custom properties at runtime. Series palette, text, grid,
tooltip, legend, radii, spacing, and shadows come from Helix semantic tokens. Charts compose with Helix
`Card`, `PageHeader`, `Badge`, `Table`, and `Tooltip`; they never recreate those components or introduce a
second visual language.

Raw ECharts imports and unthemed chart libraries are forbidden in Helix product examples and consumer
guidance. ECharts is a renderer dependency, not a public design API. Chart exposes typed data and labels,
provides an accessible summary, and retains supplied data in the DOM as a visually hidden table.

### Consequences

- Adding a chart type requires a `Chart` variant, contract update, Storybook example, accessibility review,
  and an eval prompt.
- ECharts notices and the Apache 2.0 license must be retained in distributed third-party notices.

### Amendment — 2026-10-12: blue palette, draw-in motion, area fill

Decided by the design-system owner after a preview (`ds-preview-before-ship`):

- **Palette — the rule.** Series 1 is always the primary blue (blue-600, #2563eb, the primary Button's fill
  in both themes). Every next series is a blue **far from the one before it**, so two series never read as near
  tones — and every series meets 3:1 on the page (WCAG 1.4.11) with **no outline** (owner's call: accessible,
  but no borders). Dark mode alternates light blues: 600·200·400·100·500. Light mode has no light blue that
  meets 3:1 on white (blue-400 is 2.54:1), so the contrast comes from the darkest blue instead:
  600·900·500·800·700. `series-6` stays gray. Stacked segments and donut slices are split by a page-colored gap,
  since neighbouring series are under 3:1 apart from each other.
- **Motion.** Charts draw in on load: lines sweep over `semantic.duration.draw` (700ms) with each point
  appearing as the line reaches it; bars grow one category after another and series start one after another,
  `semantic.duration.stagger` (120ms) apart; all eased with `semantic.easing.gentle`. Under
  `prefers-reduced-motion` the chart renders finished. `draw` and `stagger` are shared with illustrations
  (ADR-002 › Motion, amended the same day), which is why they are semantic rungs rather than chart-only values.
- **Area fill.** A gradient from the series color at `component.chart.area-opacity` (0.15 — opacity moves in 5% steps) to transparent —
  a chart-only value with no semantic equivalent, so a documented component literal.

### Amendment — 2026-10-13: donut update motion

When a donut keeps its categories but gets new values (switching period, filter or unit), it no longer
clears and draws in again: each slice eases to its new angle (the transitions.dev "donut chart" recipe,
previewed and approved first). The timing is `component.chart.duration-update` (400ms — the recipe's own
value; nothing on the `semantic.duration` scale matches, and shortening it to `slower` would rush a morph
the eye follows across the whole ring) with `component.chart.easing-update` → `semantic.easing.gentle`.
New categories, a different variant or new series still draw in from scratch. Under
`prefers-reduced-motion` Chart already renders with `animation: false`, so the values just change.

## Web Components

> Was the former ADR-015 — Web Components distribution: Lit, Shadow DOM, four-component pilot (merged here 2026-12-18).

> Package names updated to the `@helixds` npm scope (ADR-004 › Naming, 2026-10-07); this ADR was written when they were `@helix-ds/…`.

**Date:** 2026-09-14
**Status:** Proposed
**Deciders:** Helix DS team

### Context

Helix ships as a single distribution: `@helixds/react`, React 19 components on native HTML + Tailwind
v4. `@helixds/tokens` was already framework-agnostic before this ADR — `dist/helix.css` is plain
`:root { --helix-*: ...; }`, with no React or Tailwind dependency in the token package itself
(Tailwind is wired in one layer up, inside `packages/core/src/globals.css`). Nothing about the tokens
needs to change to be consumed outside React.

The components themselves do need a real second implementation to be consumable outside React — there
is no mechanical way to run a React component tree in a Vue/Angular/plain-HTML page. This is not a new
problem for design systems generally (see `weave-ds-template`'s four-backend approach, evaluated in a
separate conversation), but it is new for Helix, and it's exactly the category of decision root
"Component hierarchy" above and the Native HTML section already flag as needing its own ADR before implementation: a new
rendering target, not an extension of the existing one.

### Decision

**A new package, `packages/wc` (`@helixds/wc`), built with Lit, using real Shadow DOM.** Not vanilla
Custom Elements — components in this library already include real interaction logic (`Tooltip`'s
auto-placement math, `Select`'s hand-rolled listbox keyboard nav per Menu's contract) that would mean
hand-writing a reactive re-render cycle per component; Lit (~5kb) solves that once instead of per
component, at the cost of one dependency scoped only to this package. Shadow DOM (not Light DOM) for
real style encapsulation from the host page — the trade-off accepted: `packages/core/src/globals.css`'s
`[data-helix-part]` rules cannot be reused as-is, since they don't cross the shadow boundary; each
component's relevant CSS block is ported into that component's own Lit `static styles`, referencing
`var(--helix-*)` directly. Tokens themselves need no porting — CSS custom properties inherit through
Shadow DOM natively, so a consumer only needs `@helixds/tokens/helix.css` loaded once on the page.

**A four-component pilot — `Icon`, `Badge`, `Button`, `Tooltip` — not a port of all 149 components.**
Chosen to span the complexity tiers actually found in `packages/core`: `Badge` (stateless, validates
baseline plumbing), `Icon` (needed by the other three; the interop story is genuinely different from
React's — see below), `Button` (replaces `motion/react`, a React-only dependency, with a CSS `:active`
transition for the press-scale effect ADR-002 › Motion gives React via Motion), and `Tooltip` (the hardest case:
no native HTML equivalent per ADR-001 › Native HTML/Tooltip's contract, hand-rolled positioning ported from `useAutoPlacement`
(Tooltip's contract) to plain `ResizeObserver`/scroll/resize listeners, and a real Shadow DOM accessibility problem
— see below). Whether to scale beyond these four is an explicit follow-up decision, made after this
pilot is reviewed, not assumed here.

**`Icon`'s interop model changes for Web Components — it is not the React adapter from ADR-002 › Icons.** A
Custom Element cannot receive a live component reference as a prop the way React can (`icon={IconPlus}`
has no Custom-Element equivalent). `<helix-icon>` instead wraps a default `<slot>`: the consumer places
their own inline `<svg>` (from Tabler, another set, or hand-authored) as light-DOM content, and the
element applies size/color via `::slotted(svg)` CSS and reflects `aria-hidden`/`role`/`aria-label` onto
the host element. This is documented as a real, deliberate difference from `@helixds/react`'s adapter
pattern, not an oversight — the two distributions solve the same interop goal through the mechanism
each framework actually offers.

**`Tooltip`'s description text is rendered in light DOM, slotted into the shadow root for
positioning/styling — not created inside the shadow root outright.** `aria-describedby` is an ID
reference, and ID references do not reliably cross a shadow boundary from a light-DOM element (the
slotted trigger) into a *different* element's shadow tree across browsers today. `<helix-tooltip>`
therefore creates its content node as a real light-DOM child of the host element (same tree as the
slotted trigger), gives it an id, sets `aria-describedby` on the trigger pointing at that id, and
projects the node into the shadow root via a named `<slot>` purely for CSS positioning — the ID
reference resolves entirely within the light DOM, where both elements actually live.

### Consequences

- **Positive:** Helix becomes consumable outside React for the piloted components, without asking
  consumers to change how they load tokens — `@helixds/tokens/helix.css` already works.
- **Positive:** the pilot surfaces the two hardest structural questions (foreign icon interop without a
  component-reference mechanism; ARIA references across a shadow boundary) before committing to a
  49-times-larger effort of porting the full library.
- **Negative:** every future component needs its CSS re-authored into `static styles`, not just
  referenced from `globals.css` — real, ongoing duplication between the two distributions until/unless
  a shared CSS-authoring layer is built, which this ADR does not attempt.
- **Negative:** Shadow DOM means a consumer cannot override internal component styling with plain
  page-level CSS (only via the `--helix-*` custom properties, or `::part()` if added later) — a real,
  accepted trade-off of real encapsulation, not a gap to close casually.
- **Negative:** `motion/react`'s spring-based press animation is not reproduced exactly — the WC
  `Button` uses a CSS `:active` transition instead, which is visually close but not physics-identical.

### Contracts affected

None amended — `contracts/components/{Icon,Badge,Button,Tooltip}.json` describe component intent
agnostic of framework already; no contract field is React-specific enough to need a Web-Components-only
addition. `contracts/manifest.json` gains an additive `wcImplementation` field (null for every component
without one) via `scripts/generate-component-manifest.ts`.
