---
"@helixds/react": minor
---

**Breaking:** FAB's `actions` prop is now `options`, the name Menu uses for its list. `actions` stays PageHeader's slot, so one name no longer means two things (#96).

**Migration:** rename the prop, `<FAB actions={items} />` → `<FAB options={items} />`. Each entry keeps its shape (`FABAction`).
