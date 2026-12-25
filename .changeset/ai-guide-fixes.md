---
"@helixds/mcp": patch
"@helixds/react": patch
---

The MCP server tells clients its real version (read from its package.json, it said 0.1.0). AGENTS.md: the setup step matches getting-started (one `@import "@helixds/react/globals.css"`, which already includes Tailwind and helix.css), and the lint example shows a real wrong import path (`@helix/react` → `@helixds/react`).
