---
"@helixds/react": patch
---

Alert: the action and close buttons no longer receive `onClick={undefined}`, which failed the build under `exactOptionalPropertyTypes`.
