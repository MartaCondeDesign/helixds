---
"@helixds/react": minor
---

**Breaking:** AvatarGroup's `max` prop is now `maxVisible`. `max` stays the latest value a user can pick (Calendar, DatePicker, DateRangePicker) (#97).

**Migration:** rename the prop, `<AvatarGroup max={3} />` → `<AvatarGroup maxVisible={3} />`. Same meaning: how many avatars show before the `+N`.
