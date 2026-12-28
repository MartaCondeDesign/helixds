# ADR-002 — Tokens and visual foundations: tokens, sizes, elevation, motion, icons

**Date:** 2026-12-18 (merges the former ADR-002, ADR-004, ADR-005, ADR-007, ADR-014 and the token rules that lived in CLAUDE.md; each section keeps its own dates)
**Status:** Accepted

## Token policy

**Token policy — not a blanket rule, has real exceptions:**
- **Color:** always a `--helix-*` token. No exceptions. Also must pass WCAG AA contrast against its
  paired fill — see ADR-006.
- **Border-radius:** always a `--helix-*` token. No exceptions.
- **Spacing/padding:** always a token, **except** values above `128px` (`primitive.spacing.32`,
  the top of the scale) — those have no token and are legitimately hardcoded px.
  **An off-scale distance (6px, 10px…)** is split across nested boxes, one token each, in code and in Figma:
  [ADR-002 › Token architecture](docs/ADR/ADR-002-tokens-and-visual-foundations.md) → "Off-scale distances".
- **Groups:** elements of the same kind one after another (buttons, icon buttons, chips, badges) are
  `var(--helix-spacing-2xs)` (4px) apart — wider only between different groups. See
  `.ai/maps/patterns/group-spacing.md`.
- **Component height:** driven by the shared size scale (see ADR-002 › Sizes) — but documented
  per-component exceptions exist (`Badge`, `Chip` use a local density model, not the control ladder).
- **Form fields share one size set** (owner's decision 2026-10-21): Input, Textarea, Select and MultiSelect have
  one size, `m`, and no `size` prop. If one gets more sizes, all of them get the same ones — code and Figma.
  `pnpm verify:field-sizes` (pre-commit) enforces it.
- **min-width / max-width / min-height / max-height:** variable, not tokenized — a per-component
  characteristic decided by the consumer, the component, or the pattern in use (e.g. Modal's
  `min-height: 400px`). There is no system token for this — a hardcoded px value here is correct,
  not a violation (see `Button.json`'s `sizing.width` note).
  **Never a token, not even in part** (owner 2026-12-20): a max-width or min-width is written whole as a raw value,
  including the margin it keeps from the viewport (`min(560px, calc(100vw - 64px))`, not
  `calc(100vw - var(--helix-spacing-xl) * 2)`). A spacing token there would tie a layout limit to the spacing scale,
  and the Tokens panel would list it as spacing. The contract's `tokens` row for it is a `value` row, not a token row.
- **Shadow:** reserved for surfaces that visually float above other content — Modal, Tooltip,
  Popover, Menu (see [ADR-002 › Elevation](docs/ADR/ADR-002-tokens-and-visual-foundations.md)). Never use shadow on inline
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

### Status icons use icon tokens, not text tokens

**Status icons use `--helix-color-icon-*`, never `--helix-color-text-*`** — the two diverge in dark
mode on purpose: `text-{info,success,warning,danger}` is a pale tone tuned for text on a colored tint
(Badge, Chip), `icon-*` is the saturated tone for an icon on the plain page/surface (Toast, Status,
trend arrows, validation icons). Coloring an icon with `text-danger` makes it read washed-out pink next
to every other dark-mode error icon. Exception: an icon sitting *on a colored tint* matches its label's
`text-*` tone (Badge's `badge-icon-*`, Chip's CSS).

### Where tokens live

- Don't define colors in `:root`: tokens are defined in `packages/tokens/src/tokens.json`.
- Don't import from `@helixds/tokens` using `..` relative paths from inside packages/core.

## Token architecture

> Was the former ADR-002 — Token architecture: DTCG, semantic aliases, CSS custom properties (merged here 2026-12-18).

> Package names updated to the `@helixds` npm scope (ADR-004 › Naming, 2026-10-07); this ADR was written when they were `@helix-ds/…`.

**Date:** 2026-08-18
**Status:** Accepted

### Context

We need a token system that:
1. Is machine-readable (consultable by AI agents and MCP servers)
2. Generates CSS custom properties for runtime use
3. Supports dark mode without JS
4. Prevents raw hex/px values in component code

### Decision

**Three-layer DTCG JSON → CSS → TypeScript:**

```
primitive.*   → raw scale (brand.600 = #2563eb)
semantic.*    → role aliases (color.fill.primary = {primitive.color.brand.600})
component.*   → component-specific aliases (button.fill.rest = {semantic.color.fill.primary})
```

Source: `packages/tokens/src/tokens.json` (DTCG format)
Output: `packages/tokens/dist/helix.css` + `packages/tokens/dist/index.ts`

CSS naming: `--helix-{path-with-dashes}` (semantic and primitive prefixes stripped)
- `semantic.color.fill.primary` → `--helix-color-fill-primary`

**Rule:** Component CSS references only semantic tokens. Never primitive tokens.

**Dark mode:** Token file defines semantic overrides under `[data-theme="dark"]`
AND `@media (prefers-color-scheme: dark)` to handle both explicit toggle and OS default.

### Token names: a dot joins every level (2026-12-25)

A token's name joins its levels with dots, never with a dash: `color.border.neutral.light`,
`color.fill.primary.interactive.hover`, `spacing.component.xs`, `textStyle.body.m.regular`. Each level is a group of its
own in `tokens.json`. The grammar of a color key under its surface is `{role}[.interactive][.modifier][.state]`
(`contracts/token-naming.schema.json`, worked examples in `packages/tokens/CLAUDE.md` › Semantic naming vocabulary).

- **A base value with tones beside it is its group's `$root` token** (DTCG 2025.10): `color.border.neutral` holds
  `$root` (the base), `light` and `dark`. Its name stays `color.border.neutral`; an alias to it names the group,
  `{semantic.color.border.neutral}` (the DTCG schema allows no `$` in a reference).
- **CSS vars don't change**: they join the levels with dashes and leave `$root` out, so `color.border.neutral.light` is
  `--helix-color-border-neutral-light` and `color.border.neutral` is `--helix-color-border-neutral`, as before.
- **Figma names don't change**: variables keep `/` and `-` (`color/border/neutral-light`) and the builder reads both
  forms as one name. Renaming the Figma variables is a separate step, done only when the owner asks.
- `pnpm verify:tokens` reports a key with a dash.
- **A token type has one name in every layer (owner 2026-12-28).** The category is the same word in `primitive.*`
  and `semantic.*` (`primitive.size` and `semantic.size`, `primitive.spacing` and `semantic.spacing`), never two
  forms of it (`space` and `spacing`, `size` and `sizing`). Storybook's Foundation pages use that same word as their
  title, so Primitives › Size and Semantic › Size, not Sizing.

### Off-scale distances: one box per token (2026-12-18)

The spacing scale has no 6px, 10px… An off-scale distance is never hardcoded and never summed in one box: it is
split into scale tokens across nested boxes, each box bound to one spacing token.

- Badge's 6px side padding = 4px on the root (`semantic.spacing.2xs`) + 2px on the inner `badge-content` (`semantic.spacing.3xs`).
- Chip's 6px icon gap = 4px gap + 2px padding on `chip-icon`.
- Chip's dismiss button: 4px on `chip-dismiss` + 2px on the inner `chip-dismiss-icon`.

**Not allowed:** `calc(var(--helix-spacing-2xs) + var(--helix-spacing-3xs))` on one box. It is the same off-scale
value hidden: Figma can't bind a sum to a variable, so the design ends up with a raw 6.

**In code:** the inner box is a part of its own (`data-helix-part`), listed in the contract's anatomy.
**In Figma:** the same nested auto layouts, each padding or gap bound to its spacing variable.

**Enforced:** `pnpm verify:spacing-split` (`scripts/verify-spacing-split.ts`, pre-commit) fails on a padding or gap
that adds spacing tokens in one box. Its `KNOWN` list holds the one accepted case, with its reason: Combobox's
input padding, which reserves room for an absolutely positioned icon.

Distances above 128px (the top of the scale) and min/max sizes are not covered: they have no token.

### Consequences

- **Positive:** Adding a dark mode value is a one-line change in tokens.json.
- **Positive:** `--helix-color-fill-primary` can point to different primitives in different themes.
- **Positive:** AI agents can look up token values via the JSON file or a future MCP server.
- **Negative:** Adding a new token requires a build step (`pnpm build` in @helixds/tokens).
- **Negative:** The three layers add indirection — an agent reading component CSS won't see raw values.
- **Mitigation:** The tokens MCP server (Layer 8) exposes resolved values for agent lookup.

### Token policy enforcement

`scripts/verify-contract.ts` checks that component contracts only list allowed token categories.
`scripts/prop-map-check.ts` checks that component CSS doesn't use forbidden token paths.
Both run in CI and gate merges once the violation list is clean.

## Sizes

> Was the former ADR-004 - Size standard for Helix components (merged here 2026-12-18).

**Date:** 2026-08-19
**Status:** Accepted

### Context

Component sizes drift if every new component invents its own `s`, `m`, and `l` meaning.
We want `m` to mean the same physical size wherever a component exposes that size.

### Decision

Helix uses a shared size standard by default. The standard is expressed as **tokens**, not as a table of
raw px tied to prop names — the tokens exist independently of any single component's `size` prop and can be
reused by future components without redefining a ladder each time:

- `primitive.size.{50,75,100,125,150,175,200,225,250,300,350}` — a generic scale, agnostic of any component
  (same role as `primitive.spacing`, kept as its own scale because "a control's own dimension" and "the gap
  around it" are different concerns even where the numbers happen to coincide). Keys are percentages of the
  `100` rung, which anchors to `16px` (`1rem`) — the same anchor `primitive.spacing` uses.
- `semantic.size.{xs,s,m,l,xl}` — aliases `primitive.size.{100,150,200,250,300}` respectively. This
  is what the tables below actually mean by "Control scale".

#### Control scale

| Size | Token | Primitive | Height |
|------|-------|-----------|--------|
| `xs` | `semantic.size.xs` | `primitive.size.100` | `16px` |
| `s`  | `semantic.size.s`  | `primitive.size.150` | `24px` |
| `m`  | `semantic.size.m`  | `primitive.size.200` | `32px` |
| `l`  | `semantic.size.l`  | `primitive.size.250` | `40px` |
| `xl` | `semantic.size.xl` | `primitive.size.300` | `48px` |

A clean `+8px` progression — `m` lands exactly on `primitive.size.200`, the scale's own anchor point (see
"Choosing `m`" below).

Use this scale for button-like components: `Button`.

#### Field scale

| Size | Token | Primitive | Height |
|------|-------|-----------|--------|
| `s` | `semantic.size.s` | `primitive.size.150` | `24px` |
| `m` | `semantic.size.m` | `primitive.size.200` | `32px` |
| `l` | `semantic.size.l` | `primitive.size.250` | `40px` |

Use this scale for form fields such as `Input`, `Select`, and `Textarea`. **Form fields share one size set — today a single size, `m`** (owner's decision 2026-10-21): `Input`, `Textarea`, `Select` and
`MultiSelect` (the `form-field` pattern in `contracts/figma-conversion.json`) have no `size` prop. Textarea's s and l went on
2026-10-20, Input's on 2026-10-21. If one field ever gets more sizes, every field gets the same ones, in code and in Figma —
`pnpm verify:field-sizes` (pre-commit) fails otherwise. `m` uses the Control scale's `semantic.size.m`.

#### Compact/status components

`Badge` and `Chip` are documented exceptions — interactive pills are **not** on the Control scale (the old
wording contradicted the exceptions table below by listing `Chip` under Control scale too).

Default rule:
- components use the global scale unless their contract explicitly defines a local exception
- `m` is the reference size for the majority of components
- exceptions must state their local mapping in the contract and component docs

`Badge` and `Chip` use a local density model instead of the control ladder — but their values still come
from the shared `primitive.size.*` scale, just not through `semantic.size`:

| Component | `size` meaning | Local height mapping |
|-----------|----------------|----------------------|
| `Badge`   | padding density | `xs = primitive.size.125` (20px), `s = primitive.size.150` (24px) |
| `Chip`    | padding density | `s = semantic.size.s` (24px — was `primitive.size.175` (28px) until 2026-10-01: 28px chips inside a 32px field read cramped, see MultiSelect's contract), `m = primitive.size.200` (32px) |

`size` changes horizontal density; some exceptions also map size to local height steps.
This is a component-level exception, not a new global scale — but it's still a real token, never a raw
px value with nothing behind it.

**Chip now aliases the Control scale directly** (`chip.height.s` → `semantic.size.s`, `.m` →
`semantic.size.m`, as of 2026-10-01), so both its rungs track a Control-scale change. **`Badge.s` (24px)
still lands on the same px as `semantic.size.s` by coincidence** — it aliases `primitive.size.150`, and
`.ai/maps/component-token-exceptions.md` flags it 🚩 (an existing token already has this exact value).
Re-pointing it is a live option (one less primitive-direct alias) weighed against `Badge.xs` (20px, no
`semantic.size` match) staying primitive — an open 🚩 to revisit, not a closed decision; don't add it to
`KNOWN_EXCEPTIONS` to make it go away.

**One exception to that exception, added 2026-08-23:** `Chip`'s internal icon/label `gap` is `6px` at every
size, and stays an unreferenced literal — `component.chip.gap.{s,m}`, no `primitive.*` alias. `6px` doesn't
land on the `primitive.spacing.*`/`primitive.size.*` grid (both step in 4px multiples: `4`, `8`, `12`...) and
isn't meant to — it's a deliberately tighter density than either neighboring rung (`4px` reads too cramped
next to Chip's `12`/`16px` horizontal padding, `8px` reads too loose for a compact pill), not an
approximation of one. Adding a one-off `primitive.spacing.37`/`primitive.size.87` rung just to give this a
name would break the grid's own 4px rhythm for every other consumer, for a value only Chip uses — worse than
the literal it would replace. Reviewed and kept as-is; `.ai/maps/component-token-exceptions.md`'s audit
records this in `KNOWN_EXCEPTIONS` (tag `ADR`, pointing here) rather than flagging it as a gap.

**FAB, added 2026-09-09:** ships a single size (48px, `semantic.size.xl` — the Control scale's own `xl`
rung, previously defined but unwired to any component). `FAB`'s revealed speed-dial actions
(`component.fab.action.height`) are their own documented local exception at `36px`
(`primitive.size.225`) — a size between Control's `m` (32px) and `l` (40px) that exists specifically
because a speed-dial action reads as "smaller than the trigger" without needing a whole second control
scale for one component's secondary elements. Same category as Badge/Chip's density model above: a real,
traceable primitive alias, not a magic number.

**Switch and Button l, added 2026-09-24:**
- `Switch` `m` is **20px** (`primitive.size.125`) — the Switch uses its own track proportions, not the
  control ladder (which jumps from 16px to 24px), same category as Badge/Chip above.
- `Button` `l` keeps **20px** of horizontal space per side, built from two real scale steps instead of an
  off-scale 20px: the button pads `16px` (`semantic.spacing.component.l`, same as size `m`) and its
  `button-label` box — a box inside the box — adds `4px` per side (`semantic.spacing.component.xs`, via
  `component.button.label.padding.x-l`). No literal, no exception: both values are on the scale.

### Rules

- Use the global scale by default.
- Exceptions must be explicit in the contract and docs, and must still alias `primitive.size.*` — a
  component-local value is allowed, an unreferenced px literal is not, **except** `Chip.gap` above, the one
  documented case where forcing a primitive alias would cost more (a grid-breaking rung) than it buys.
- `m` remains the reference size for standard components.
- Prefer the Button size ladder as the reference for new interactive components.

#### Choosing `m` for a new component

Every component that exposes 2+ sizes MUST map one of them to `m` — a size ladder without an `m` rung
isn't valid. `m` is the default size whenever the component doesn't specify otherwise.

When scaffolding a new component, ask the user which of its sizes is the default before writing the
contract — don't assume. Whatever they answer, label that rung `m`.

If it isn't obvious from that answer which of the component's own literal size values should be `m`: pick
whichever is numerically closest to `32px` (`primitive.size.200`, the scale's own anchor rung — the Control
scale's `m` sits exactly on it, by design). Example: a component with two sizes measuring `40px` and `48px`
— `40` is closer to `32` than `48` is, so `40` becomes `m`.

### Consequences

- `Button` stays visually aligned to its own scale; `Input`/`Select`/`Textarea` stay aligned to each other
  and share Button's `s`/`m`/`l` tokens.
- Compact status components (`Badge`, `Chip`) can remain compact without polluting the shared control
  scale, while still being real, traceable tokens instead of magic numbers.
- New components always get an unambiguous `m` without re-litigating the scale from scratch.

## Elevation

> Was the former ADR-005 — Elevation policy: shadow reserved for overlay surfaces (merged here 2026-12-18).

**Date:** 2026-08-23
**Status:** Accepted

### Context

Helix's visual language is flat, not skeuomorphic. Before this decision, `Card` (and by composition
the StatCard pattern) carried a `box-shadow` (`component.card.shadow` → `semantic.shadow.s`) purely as a decorative
"lift" — the same visual weight regardless of whether the surface actually floats above other content. This
made inline content (a dashboard widget grouping other components) read as elevated the same way a genuinely
floating surface (a menu, a tooltip) would, with no way to tell them apart at a glance.

### Decision

**Shadow is reserved for surfaces that visually float above other content** — an element that overlaps or
overlays the layout beneath it, not one that sits inline within it. Concretely:

- **Gets a shadow:** Dialog, Tooltip, Popover, Menu, and any other overlay/portal-rendered surface — these
  aren't implemented yet (see [ADR-001 › Native HTML](ADR-001-component-foundation.md) — each needs its
  primitive choice in its contract before implementation), but `component.dialog.shadow` stays reserved in `tokens.json`
  for when Dialog is built.
- **Amendment, 2026-09-09 — FAB also gets a shadow.** FAB is the first exception to "shadow means overlay/
  portal": it's not portaled and doesn't overlay other content the way a Dialog or Menu does, but it *does*
  genuinely float — a fixed/absolute-positioned action sitting above the page's normal flow, not an inline
  content grouping like Card. `component.fab.shadow` → `{semantic.shadow.m}` (the "popovers, menus"
  prominence tier — a docked FAB reads at that weight, not a full-screen Dialog's `xl`). See
  [ADR-002 › Motion](ADR-002-tokens-and-visual-foundations.md) for the motion effect FAB pairs this with.
- **Never gets a shadow:** Card, and anything that composes Card (the StatCard pattern, and any future
  dashboard-widget pattern) — these are inline content groupings, not overlays. Definition comes from
  `fill` + `border` only.
- **Not affected by this rule:** `component.input.shadow.focus` — a focus-ring glow, not an elevation
  shadow. Different concept, same CSS property; keep as-is.

`Card.fill` moves from `{semantic.color.fill.surface}` (`#f8fafc`, a light gray) to
`{semantic.color.fill.page}` (`#ffffff`, pure white) in the same change — with no shadow to separate it
from the page, a gray fill read as a dim, undefined smudge rather than a deliberate flat surface. White
fill + a 1px `border` is what actually reads as "a card" without elevation doing the work.

### Consequences

- **Positive:** A shadow anywhere in the UI now reliably means "this floats above the layout" — no more
  guessing whether a shadowed box is a modal or just a grouped widget.
- **Positive:** `Card` and the StatCard pattern read as flat, consistent with the rest of Helix's visual
  language.
- **Negative:** Any layout that relied on Card's shadow for visual separation from a similarly-colored page
  background now depends entirely on the border + whatever spacing surrounds it — worth a visual check on
  existing patterns/pages that nest Card on a non-white ancestor background.
- **Enforcement:** `contracts/components/Card.json`'s `tokenPolicy.allowed` no longer lists `shadow` —
  `scripts/verify-contract.ts` will flag a future attempt to reintroduce it via a token reference in Card's
  contract. `component.card.shadow` was removed from `tokens.json` outright (not deprecated in place) —
  there's no reading of "Card's shadow" that stays valid after this decision.

### Glass (2026-12-28)

**Status:** Accepted (owner picked option A, 2026-12-28)

**Context.** A glass surface is a backdrop blur, not a color: it shows, blurred, whatever sits behind it. Over a
plain page there is nothing to blur, so a glass Card looks the same as a solid one with a shadow. It only reads
as glass over content that moves under it (a sticky header over a scrolling table), over color, or over data.
Its text is measured against the fill mixed with that backdrop, so the fill's opacity decides the contrast.

**Decision.** Glass is two semantic tokens on top of what already exists, with no `glass` composite type
(DTCG has none):

- `semantic.blur.glass` = 16px: the `backdrop-filter: blur()` behind the surface.
- `semantic.opacity.glass` = 0.85: how much of the surface is its own `semantic.color.fill.page`
  (`color-mix(in srgb, var(--helix-color-fill-page) calc(var(--helix-opacity-glass) * 100%), transparent)`).
  Dark mode follows `fill.page` with no token of its own.
- Border `semantic.color.border.neutral.light` and, for a floating surface, `semantic.shadow.m`, as today.

Rules:

- **Only for floating layers** (the same surfaces this section lets have a shadow, plus a sticky header):
  Toast, Popover, Menu, a sticky page header, the Modal backdrop (blurred behind its own `overlay-opacity`). Never
  Card or anything inline: on a plain page it adds nothing.
- **Text on glass:** `text.neutral` and `text.neutral.light` only. In the worst case (black behind it in
  light mode, white in dark) 0.85 gives `text.neutral` 13:1 / 10.4:1 and `text.neutral.light` 5.5:1 / 4.45:1, and
  `text.primary` 3.8:1 in light, so no links on glass. A filled control (Button, Badge) keeps its own fill.
- **Fallback:** a solid `fill.page` under `prefers-reduced-transparency: reduce` and where `backdrop-filter`
  isn't supported.
- A component that uses glass gets its own `component.{name}.*` tokens aliasing these two (as
  `component.modal.overlay-opacity` does today); each one is a contract change, approved on its own.
- Rejected: 0.7 / 24px (more visible, but `text.neutral.light` falls under AA), compared side by side with A
  on plain, color and data backdrops in both themes.

## Motion

> Was the former ADR-007 — Motion (merged here 2026-12-18).

**Date:** 2026-09-09
**Merged 2026-12-05:** absorbs the former ADR-006 (liquid-gooey, superseded) and the former ADR-024 (illustration motion).
**Status:** Accepted

### Context

Some components need motion that CSS transitions and `@keyframes` over `semantic.duration.*` /
`semantic.easing.*` can't express on their own: spring-based position and scale, enter/exit presence, and
drag-reorder (including of real table rows). Helix also needs a rule for motion that isn't component
feedback at all — animated explainer illustrations — which runs on a very different scale.

#### Rejected alternative: liquid-gooey (SVG filter)

`liquid-gooey` (an SVG-filter "gooey" library) was adopted first and replaced with Motion the same day.
Its SVG-filter approach caused a long, expensive debugging tail: `blur`/`contrast` tuning that couldn't
give both "visible gooey character mid-motion" and "zero connection at an 8px resting gap" at control
scale; a blob shape measured from the wrong wrapper element (no `border-radius`) that rendered as a
visible rectangle behind rounded Chips; `shadow` needing a `getComputedStyle`-resolved literal because
the library's `parseShadow()` couldn't read a CSS custom property; and a bus-factor risk (single
maintainer, ~5 weeks old at adoption) that never went away. None of that is inherent to animation — it's
specific to a young, narrow, SVG-filter library. **What's given up:** the literal gooey silhouette merge
(two shapes blending into one blob) has no Motion equivalent. If that look is wanted again, an SVG-filter
library must be re-evaluated on its own merits for that one use case.

### Decision

**Motion (`motion` on npm, imported from `motion/react`) is the sanctioned animation engine.** Checked
against its own docs: spring-based `animate`/`transition` for position/scale motion, `AnimatePresence`
for enter/exit, and a native `Reorder.Group`/`Reorder.Item` API whose `as` prop renders real
`tr`/`tbody` elements, so table rows need no DOM-layout workaround.

Rules for every component that uses Motion:

1. **Reduced motion is NOT automatic** — checked against motion.dev's accessibility docs, not assumed.
   Every component scopes its own `<MotionConfig reducedMotion="user">` locally around its animated
   elements, and never relies on the consuming app having wrapped its root in one — a shared component
   can't assume that setup exists.
2. **Shadow is plain CSS** — `box-shadow: var(--helix-…)` in CSS, under
   [ADR-002 › Elevation](ADR-002-tokens-and-visual-foundations.md)'s allow-list. No `getComputedStyle` resolution of shadow
   tokens. `resolveTokenPx` (returns a number) stays for numeric Motion values such as `animate.x`/`y`
   offsets.
3. **Colors and distances stay tokens**, as everywhere in Helix — durations and easings alias
   `semantic.duration.*` / `semantic.easing.*`.

See [`.ai/maps/patterns/motion-effects.md`](../../.ai/maps/patterns/motion-effects.md) for the current
component↔effect table and usage checklist.

#### Morph (container transform)

**Added 2026-12-28 (owner).** One element reshaping into another (a button opening into a search field or a
card) goes through `<Morph>` in `@helixds/react`, never per component. It pairs parts by their
`data-helix-part` names (icon with icon, text with text; text that starts with the same words keeps them and
grows), so the effect is the same on every pair and the pairs live in the effect, not in each contract. Its
timings are two tokens of their own, `semantic.duration.morph` (400ms, opening; closing uses
`semantic.duration.slower`) and `semantic.easing.emphasized`, plus `exit`/`enter` for what has no pair. It
uses the Web Animations API, not Motion: Motion's `layoutId` only reaches parts that are Motion elements.
Rules: [`.ai/maps/patterns/morph.md`](../../.ai/maps/patterns/morph.md).

#### One-off CSS motion

Not every animation goes through Motion. A single, self-contained gesture (a shake on `invalid`, an
in-place content swap) may be a plain CSS `@keyframes`. Its timings and easings alias `semantic.*`
tokens; a value tuned for that one gesture, with no shared cross-component concept to alias, stays a
component-local literal (`component.<name>.*`) — aliasing it to an unrelated scale (e.g. hover/press
`transform.scale.*`) would misdescribe it. If a second component needs the same gesture, promote those
values to `semantic.*`.

### Illustration motion

Animated explainer illustrations are a different kind of motion from component motion:

| | Component motion | Illustration motion |
|---|---|---|
| Purpose | Feedback on an interaction | Telling a story in scenes |
| Length | 80–300ms | 15–20s loops, scenes held ~2s |
| Trigger | User action | Plays on its own, loops |
| Engine need | Springs, presence, reorder | A timeline, and drawing SVG strokes |

Reusing `semantic.duration.*` / `semantic.easing.*` for both would blur the scales — a 2.2s "hold" has no
place next to a 120ms hover, and tuning one would silently change the other. Drawing SVG strokes also
needs care: Motion writes some properties as SVG attributes and others as inline style, and a reset on
the other channel left connector lines undrawn. GSAP's DrawSVG was tried for strokes and dropped: one
engine is simpler, and GSAP's license isn't OSI open source.

#### Decision

1. **Own token family: `component.illustration.motion.*`** in `tokens.json` (CSS vars
   `--helix-illustration-motion-*`): `duration.{enter, exit, emphasis, draw, recolor}`, `stagger`,
   `hold`, `easing.{enter, exit, emphasis, draw}`. Where a value is shared with components it aliases the
   semantic token instead of keeping its own copy (`duration-exit` → `semantic.duration.slower`,
   `duration-draw` → `semantic.duration.draw`, `stagger` → `semantic.duration.stagger`, `easing-enter` →
   `semantic.easing.gentle`); values only illustrations use stay literals in that group. Components never
   read `component.illustration.*`.
2. **One engine: Motion** — every effect in an illustration (opacity, scale, move, recolor, shape morph
   via `attrX`/`attrY`/`width`/`height`/`rx`) **and SVG strokes**, on a single timeline that is also the
   clock for looping, seeking and off-screen pausing. Strokes go through the runtime's `b.draw()` /
   `b.undraw()` (and `drawn()` for the still picture), which set `stroke-dasharray` to the path's
   `getTotalLength()` and animate `stroke-dashoffset` in px. Never animate a stroke by hand with
   `pathLength` or a unitless dashoffset.
3. **An illustration is only the animation** — no title, caption or Pause button inside the box, on a
   plain `fill.page` background. It still honors `prefers-reduced-motion` (shows the finished picture, no
   animation) and pauses when off-screen. Captions and a Pause button remain optional hooks, off by
   default.

#### Consequences

- No extra dependency: illustrations use the same MIT-licensed `motion` package as components.
- A stroke animated outside `b.draw()` / `b.undraw()` is a violation of this rule.
- **Accessibility trade-off:** a loop longer than 5s that plays next to other content needs a way to
  pause it (WCAG 2.2.2). Without a button in the box, the page or medium hosting the illustration owns
  that — a video/GIF player's own controls, or turning the optional toggle back on in a docs page.
- No illustrations ship today (removed 2026-10-21 at the owner's request); the
  `component.illustration.motion.*` tokens stay in `tokens.json` and this section applies to future ones.

### Consequences

- **Positive:** far less debugging surface — Motion's spring/tween system is deterministic and doesn't
  depend on SVG filter tuning that varies with element size and resting gap.
- **Positive:** `Reorder`'s `as` prop is a real, documented escape hatch for semantic elements.
- **Positive:** one mature, MIT-licensed animation dependency for components and illustrations alike — no
  single-maintainer engine risk.
- **Negative:** the gooey blob-merge visual is gone (see the rejected alternative above).
- **Negative:** reduced motion is opt-in per component — forgetting the local `MotionConfig` is a real
  accessibility bug (ADR-005 › Status's stability criteria check for it).
- Drag-reorder remains a Storybook-only pattern; it doesn't change Table's or Card's contracts.

## Icons

### Every icon renders through `Icon`

**Never render a Tabler icon directly — always go through the `Icon` component**
(`packages/core/src/components/Icon/`, contract: `contracts/components/Icon.json`).
`<IconPlus size={16} stroke={1.5} />` re-implements sizing/stroke/color/aria at every call site and
drifts (that's exactly what happened before this rule existed — several components silently
diverged from the contract's own "always 16px" wording). Every component that renders an icon —
new or existing — must go through it instead: `<Icon icon={IconPlus} size={16} />`.
- Component `icon`/`iconEnd` props take the Tabler icon **component reference**, not a
  pre-instantiated element: `icon?: TablerIcon`, not `icon?: React.ReactElement`. Consumers pass
  `icon={IconPlus}`, never `icon={<IconPlus size={16} />}`.
- **Never pass `stroke` to change how heavy an icon looks** — `Icon` derives it from `size` via
  the stroke rule ([ADR-002 › Icons](docs/ADR/ADR-002-tokens-and-visual-foundations.md), `Icon/iconStroke.ts`). To
  re-weight icons, edit `ICON_STROKE_PX_BY_SIZE` (real on-screen px per size), not call sites.
- `pnpm verify:icons` scans `packages/**/*.tsx` for a raw `<IconXxx>` JSX tag outside
  `packages/core/src/components/Icon/` (the one legitimate place it renders one) and reports any
  violation — run it after adding or touching a component with an icon.


> Was the former ADR-014 — Icons (merged here 2026-12-18).

**Date:** 2026-09-14
**Status:** Accepted
**Deciders:** Helix DS team

Merged 2026-12-05: absorbs the former ADR-017 (icon stroke rule).

### Context

Icons were rendered and typed inconsistently across Helix:

- **Coupled to Tabler by type.** `Icon`'s prop was typed `icon: TablerIcon`, imported from
  `@tabler/icons-react` — and the same type was duplicated in 10 consumer files (`Input`, `Chip`,
  `FAB`, `Button`, `IconButton`, `NavItem`, `Badge` and `Toast` among them). A consumer with its own
  icon set (brand glyphs, another open-source set) had no way to pass it through `icon`/`iconEnd`.
  Yet `Icon.tsx` was never Tabler-specific in behavior: it only reads `size`, `stroke`, `color` and
  `className` off the component it receives. The coupling lived entirely in the type.
- **Stroke tuned in the wrong unit.** Tabler icons draw on a fixed `viewBox="0 0 24 24"`, so the
  `stroke` attribute is in viewBox units and the line a user actually sees is:

  ```
  real px = stroke × size / 24
  ```

  The previous scale, tuned in `stroke` units, let the real line drop to **1.0px at 12px** (Badge)
  and ~1.1px at 14px (Chip) — visibly weaker than the semibold text beside it — and it lived in
  three places that had drifted apart.

### Decision

#### 1. Every icon renders through the `Icon` component

`Icon` (`packages/core/src/components/Icon/`) is the single, mandatory wrapper every component
renders an icon through ("Every icon renders through `Icon`", above). `pnpm verify:icons` enforces it: it checks that
every icon renders *through* `Icon`, whatever icon set is passed to it.

#### 2. Library-agnostic typing

**`Icon`'s `icon`/`iconEnd` props are typed structurally, not by importing Tabler's type.**
`HelixIconComponent` (`Icon.types.ts`) describes exactly the prop shape `Icon.tsx` consumes —
`size?`, `stroke?`, `color?`, plus standard `React.SVGProps<SVGSVGElement>` passthrough — with no
import from `@tabler/icons-react`. Every Tabler icon already satisfies this shape, so no existing
usage changes. Tabler remains the **documented default set** (Storybook, `Icon.doc.ts`,
`contracts/components/Icon.json`'s `iconStyle`); only the hard type dependency is removed.

**Sites that duplicated `TablerIcon` import `HelixIconComponent` from `../Icon` instead** — one
canonical definition instead of 10 copies.

**`createIconAdapter` covers icon sets with an incompatible prop dialect.** Not every set speaks
`size`/`stroke`/`color` — Lucide uses `strokeWidth`, some filled/solid sets have no stroke at all.
`Icon/createIconAdapter.ts` wraps a foreign icon component into `HelixIconComponent` shape via a
prop-name mapping (`strokeProp`/`sizeProp`/`colorProp`, `strokeProp: false` when the set has no
stroke). A set that already matches the shape needs no adapter — it's an escape hatch, not the
primary path.

#### 3. The stroke rule

1. **The rule is defined in real rendered px, per icon size**, not in `stroke` units:

   | Icon size | Line width on screen |
   |-----------|----------------------|
   | 12        | 1.3px                |
   | 14        | 1.4px                |
   | 16        | 1.5px                |
   | 18        | 1.5px ¹              |
   | 20        | 1.7px                |
   | 24        | 1.8px                |
   | 28        | 2.0px                |
   | 32        | 2.2px                |
   | 36        | 2.4px                |
   | 40        | 2.8px                |

   ¹ 18px is IconButton's default (`m`) icon size; next to Button's 16px / 1.5px icons, 1.6px
   read visibly heavier, so 16 and 18 share 1.5px.

   These are the only numbers anyone designs or edits. The SVG `stroke` attribute is an internal
   conversion done in code — never documented as a design value.

2. **One source of truth:** `ICON_STROKE_PX_BY_SIZE` in
   `packages/core/src/components/Icon/iconStroke.ts`. `iconStrokeForSize(size)` turns it into the
   SVG attribute, interpolates px linearly for sizes between rungs, and keeps the edge rung's
   proportions outside 12–40. Both are exported from `@helixds/react`.

3. **Automatic, never per call site.** `Icon` applies `iconStrokeForSize(size)` whenever `stroke`
   isn't passed. Components never pass `stroke` to make an icon heavier or lighter — they pick a
   `size`, the rule does the rest.

4. **Changing icon weight** — edit the px values in `ICON_STROKE_PX_BY_SIZE`, then update this table
   and `contracts/components/Icon.json` → `iconStyle.helixStrokeRule` to match. Nothing else.
   Constraints on any new table:
   - real px must never decrease as size grows (a bigger icon is never thinner);
   - the line grows faster as icons get larger: +0.1px per step up to 24px, +0.2px per 4px from
     24 to 36, +0.4px from 36 to 40 — a large icon with a thin line reads as a wireframe, not a symbol;
   - check the smallest rung against the text it sits next to (Badge 12px, Chip 14px) — that's where
     the rule is felt first.

5. **Allowed one-off overrides** — only when the icon *is* the whole signal of a control, at least as
   thick as the rule at that size, with a comment at the call site. Today: Checkbox's
   checkmark/minus (`stroke={3}` at 12px = 1.5px real).

### Consequences

- **Positive:** a consumer can pass their own icon set through every Helix component's
  `icon`/`iconEnd` prop without forking `Icon.tsx` or any component that renders one.
- **Positive:** the icon type constraint lives in exactly one file (`Icon.types.ts`) — future
  icon-shape changes are a one-file edit.
- **Positive:** Badge/Chip icons gain ~30% real weight; the line grows steadily from 1.3px to 2.8px.
  One edit to `ICON_STROKE_PX_BY_SIZE` re-weights every icon in the system, and the Icons browser
  story imports `iconStrokeForSize` instead of keeping its own copy.
- **Neutral:** Figma icon masters (24×24) use 1.8, and every icon instance inside a component carries
  the real px for its display size as a `strokeWeight` override.
- **Neutral:** `<helix-icon>` (Web Components, ADR-001 › Web Components) can't import `@helixds/react`, so it keeps a
  copy of the px table — keep it in sync when the table changes.
- **Negative:** `createIconAdapter` only maps prop *names*, not deeper rendering differences (a set
  that renders multi-color icons, or whose `size` expects a string like `'1em'`) — those need a
  purpose-built wrapper.

### Contracts affected

Amended: `contracts/components/Icon.json` (`props[0].icon` description, `interop` note,
`iconStyle.helixStrokeRule`).
