---
"@helixds/react": minor
"@helixds/mcp": minor
---

Component dependency graph. The manifest shipped in `@helixds/react` (`dist/contracts/manifest.json`) now says, for every component, what it uses and what uses it (`dependsOn`, `dependents`), its `subcomponents` and its `impact` — every component a change to it reaches. `helix_get_contract` and `helix_get_contracts` answer with a `dependencies` block (`uses`, `usedBy`, `subcomponents`, `usedInPages`, `impact` and a note on what a change reaches).
