---
'@helixds/react': patch
---

Toast no longer dismisses itself at once when the app's CSS is minified: token durations are read in ms whatever unit the CSS holds (`4s` as well as `4000ms`), which also fixes Button, Menu, Modal, SidePanel and Accordion close transitions in production builds.
