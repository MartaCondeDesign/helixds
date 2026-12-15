# ADR-007 — Motion

**Date:** 2026-09-09
**Merged 2026-12-05:** absorbs ADR-006 (liquid-gooey, superseded) and ADR-024 (illustration motion).
**Status:** Accepted

## Context

Some components need motion that CSS transitions and `@keyframes` over `semantic.duration.*` /
`semantic.easing.*` can't express on their own: spring-based position and scale, enter/exit presence, and
drag-reorder (including of real table rows). Helix also needs a rule for motion that isn't component
feedback at all — animated explainer illustrations — which runs on a very different scale.

### Rejected alternative: liquid-gooey (SVG filter)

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

## Decision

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
   [ADR-005](ADR-005-elevation-policy.md)'s allow-list. No `getComputedStyle` resolution of shadow
   tokens. `resolveTokenPx` (returns a number) stays for numeric Motion values such as `animate.x`/`y`
   offsets.
3. **Colors and distances stay tokens**, as everywhere in Helix — durations and easings alias
   `semantic.duration.*` / `semantic.easing.*`.

See [`.ai/maps/patterns/motion-effects.md`](../../.ai/maps/patterns/motion-effects.md) for the current
component↔effect table and usage checklist.

### One-off CSS motion

Not every animation goes through Motion. A single, self-contained gesture (a shake on `invalid`, an
in-place content swap) may be a plain CSS `@keyframes`. Its timings and easings alias `semantic.*`
tokens; a value tuned for that one gesture, with no shared cross-component concept to alias, stays a
component-local literal (`component.<name>.*`) — aliasing it to an unrelated scale (e.g. hover/press
`transform.scale.*`) would misdescribe it. If a second component needs the same gesture, promote those
values to `semantic.*`.

## Illustration motion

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

### Decision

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

### Consequences

- No extra dependency: illustrations use the same MIT-licensed `motion` package as components.
- A stroke animated outside `b.draw()` / `b.undraw()` is a violation of this rule.
- **Accessibility trade-off:** a loop longer than 5s that plays next to other content needs a way to
  pause it (WCAG 2.2.2). Without a button in the box, the page or medium hosting the illustration owns
  that — a video/GIF player's own controls, or turning the optional toggle back on in a docs page.
- No illustrations ship today (removed 2026-10-21 at the owner's request); the
  `component.illustration.motion.*` tokens stay in `tokens.json` and this section applies to future ones.

## Consequences

- **Positive:** far less debugging surface — Motion's spring/tween system is deterministic and doesn't
  depend on SVG filter tuning that varies with element size and resting gap.
- **Positive:** `Reorder`'s `as` prop is a real, documented escape hatch for semantic elements.
- **Positive:** one mature, MIT-licensed animation dependency for components and illustrations alike — no
  single-maintainer engine risk.
- **Negative:** the gooey blob-merge visual is gone (see the rejected alternative above).
- **Negative:** reduced motion is opt-in per component — forgetting the local `MotionConfig` is a real
  accessibility bug (ADR-018's stability criteria check for it).
- Drag-reorder remains a Storybook-only pattern; it doesn't change Table's or Card's contracts.
