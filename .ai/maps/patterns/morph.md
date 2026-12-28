---
name: morph
category: motion
components: [Morph, Button, Input, Card]
when: "One element turns into another in place (a button that opens into a search field or a card) and the person should see where the new thing comes from."
---

# Pattern: Morph (container transform)

One element reshapes into another. The box travels, the parts both share travel with it, and the rest
fades. Approved by the owner on 2026-12-28 after a preview (button into search field, "shared parts").

## Use it through `<Morph>`, never by hand

```tsx
import { Morph, Button, Input } from '@helixds/react';
import { IconSearch } from '@tabler/icons-react';

<Morph
  expanded={open}
  collapsedView={<Button icon={IconSearch} onClick={() => setOpen(true)}>Search</Button>}
  expandedView={<Input label="Search" hideLabel icon={IconSearch} placeholder="Search components and tokens" />}
/>
```

`<Morph>` finds the shared parts by itself, so the effect plays the same on any pair of Helix components and
nobody (person or agent) chooses the pairs. Never rebuild the effect with your own CSS or Motion code, and
never write pairs into a contract: if a pair comes out wrong, fix the rule here and in
`packages/core/src/lib/morph/morphEngine.ts`, so every component follows.

## The four rules

1. **The box.** The visible box of one view (the largest element with a fill or a border) becomes the box of
   the other: position, size, fill, border, radius and shadow. Both views' content stays clipped inside it.
2. **Pairs of the same kind**, read from `data-helix-part` names:
   - `*-icon` with `*-icon`, `*-icon-end` with `*-icon-end`;
   - text with text: `*-label`, `*-field` (its value or placeholder), `*-title`, `*-header`, `*-value`, `*-text`.
   Among text parts, the one whose words start the same wins; otherwise they pair in order. A part that
   doesn't show (a screen-reader-only label) doesn't pair. Pairs travel with the box, same duration and curve,
   changing color, size and weight on the way. Two different icons cross-fade while they travel.
3. **Text that grows.** When two texts start with the same words ("Search" and "Search components and
   tokens"), those words stay and travel; only the rest fades in after them (or out, closing).
4. **What has no pair fades**: out first, then in.

## Timings: tokens only

| What | Token |
|---|---|
| Box and pairs, opening | `semantic.duration.morph` (400ms) |
| Box and pairs, closing | `semantic.duration.slower` (300ms) |
| Curve of the box and pairs | `semantic.easing.emphasized` |
| No pair, leaving | `semantic.duration.exit` (150ms) |
| No pair, arriving | `semantic.duration.enter` (250ms, after exit) |

The engine reads them from CSS at run time, so overriding the variables on an ancestor changes one place only
(Storybook's slow-motion switch does this). Under `prefers-reduced-motion: reduce` the views swap at once.

## Behavior that comes with it

- **Room:** both views share one grid cell, so `<Morph>` keeps the room of the larger view and nothing
  around it jumps.
- **Focus:** if focus was in the view that leaves, it moves to the first focusable element of the view that
  arrives (WCAG 2.4.3). The view not shown is `inert` and `aria-hidden`.
- **Closing** is the app's call: wire Esc, a close button or a blur on an empty field, as in the stories.

## Why not Motion

ADR-002 › Motion makes Motion the engine for component motion, but its shared-layout animation (`layoutId`)
only works on parts that are Motion elements, which would mean changing every component. The morph measures
the two real views and animates stand-ins with the Web Animations API instead, so it needs nothing from the
components but their `data-helix-part` names.

See it: Storybook › Foundation › Semantic › Motion, table Effect (a small animation of the morph).
