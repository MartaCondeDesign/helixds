# Session errors

Every tool error a Claude Code session hits in this repo, written by `scripts/claude-error-trace-hook.mjs`:
`<YYYY-MM>/<session>.jsonl`, one line per error (tool, the error's first line, a command's first words, time) and one
`recovered` line when the same tool works again (the minutes the error cost). Never code, prompts or command output.

`pnpm eval:errors <YYYY-MM>` writes `<YYYY-MM>.md`: the month's errors grouped by kind, most expensive first, whether each
one is already in `.ai/skills/components-to-figma.md` → "Common API errors and fixes", and by tool. On the 1st of every
month a scheduled task runs it for the month before, writes the **Proposals** (what would stop each expensive or new error,
and the time it would save) and opens a pull request for the owner.

The files are committed with the session's work: a session that commits nothing leaves no record.
