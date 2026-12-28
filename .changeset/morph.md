---
"@helixds/react": minor
"@helixds/tokens": minor
---

New `Morph` effect (container transform): `<Morph expanded collapsedView expandedView />` turns one view into the other, pairing their parts by `data-helix-part` (icon with icon, text with text) so they travel with the box while the rest fades. New tokens `semantic.duration.morph` (400ms, on the new `primitive.duration.400`) and `semantic.easing.emphasized`. Rules: `.ai/maps/patterns/morph.md`.
