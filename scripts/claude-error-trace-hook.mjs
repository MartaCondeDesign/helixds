#!/usr/bin/env node
/**
 * Records every tool error an agent hits in this repo (owner's ask 2026-12-16): a Figma script that throws, a command
 * that fails, an edit that doesn't apply… one JSON line each in quality/session-errors/<YYYY-MM>/<session>.jsonl.
 * One file per session, so sessions on different machines and branches never conflict. The files are tracked: a
 * cloud session's container is thrown away, its commit isn't. `pnpm eval:errors` turns a month into a report.
 *
 * .claude/settings.json runs it on PostToolUseFailure (every tool) and on PostToolUse for MCP tools (an MCP error can
 * come back as a result with isError) and Bash. When a tool works again after an error in the same session it writes
 * a `recovered` line: the minutes between the two are the time the error cost.
 *
 * A line holds the tool, the first line of the error (trimmed, long tokens and paths of the home folder redacted),
 * a command's first words, the session and the time: never code, prompts or a command's output.
 * HELIX_TRACES=off turns it off. Never fails the call: every error is swallowed.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readPayload, projectDir } from './hook-io.mjs';

const MAX = 240;

/** The first meaningful line of an error, without secrets or a home folder. */
export function cleanError(text) {
  const lines = String(text ?? '').split('\n').map(l => l.trim()).filter(l => l && !/^(at |\^|~+$|>)/.test(l));
  const line = lines.find(l => /error|cannot|can't|not |fail|invalid|refus|denied|exceed|timeout|timed out|missing|unexpected/i.test(l)) ?? lines[0] ?? '';
  return line
    .replace(/\b(?:sk|ghp|gho|ghs|xox[bp]|AKIA)[\w-]{10,}/g, '‹secret›')
    .replace(/\b[A-Za-z0-9+/_-]{40,}={0,2}/g, '‹long›')
    .replace(new RegExp(os.homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '~')
    .slice(0, MAX);
}

/** What went wrong in a PostToolUse payload, or null when the call worked. */
export function errorOf(payload) {
  if (payload.hook_event_name === 'PostToolUseFailure') return cleanError(payload.error ?? payload.tool_response ?? 'failed');
  const r = payload.tool_response;
  if (r == null) return null;
  if (typeof r === 'object' && !Array.isArray(r)) {
    if (r.isError || r.is_error) return cleanError(JSON.stringify(r.content ?? r));
    if (typeof r.exitCode === 'number' && r.exitCode !== 0) return cleanError(r.stderr || r.stdout || `exit ${r.exitCode}`);
    if (r.interrupted) return null;
    return null;
  }
  const s = typeof r === 'string' ? r : JSON.stringify(r);
  return /"isError"\s*:\s*true/.test(s) ? cleanError(s) : null;
}

/** A command's first words (`pnpm test:figma-build`), never its arguments' content. */
export function commandOf(input = {}) {
  const c = Array.isArray(input.command) ? input.command.join(' ') : input.command;
  if (typeof c !== 'string') return undefined;
  const first = c.trim().split(/\s*(?:&&|\|\||;|\|)\s*/)[0] ?? '';
  const words = [];
  for (const w of first.split(/\s+/)) { if (words.length === 3 || w.startsWith('-') || /[=/'"$`<>]/.test(w)) break; words.push(w); }
  return words.join(' ').slice(0, 60) || undefined;
}

export const errorsDir = (payload) => process.env.HELIX_ERRORS_DIR || path.join(projectDir(payload), 'quality/session-errors');

async function main() {
  if (/^(off|0|false)$/i.test(process.env.HELIX_TRACES ?? '')) return;
  const payload = await readPayload();
  if (!payload || !payload.tool_name) return;
  const tool = String(payload.tool_name);
  const session = String(payload.session_id ?? 'no-session').replace(/[^\w-]/g, '').slice(0, 64) || 'no-session';
  const now = new Date();
  const dir = path.join(errorsDir(payload), now.toISOString().slice(0, 7));
  const pendingFile = path.join(process.env.HELIX_ERRORS_STATE_DIR || os.tmpdir(), `helix-error-pending-${session}.json`);
  let pending = {};
  try { pending = JSON.parse(fs.readFileSync(pendingFile, 'utf8')); } catch {}
  const write = (line) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, `${session}.jsonl`), JSON.stringify(line) + '\n');
  };

  const error = errorOf(payload);
  if (error) {
    write({ at: now.toISOString(), kind: 'error', tool, command: tool === 'Bash' ? commandOf(payload.tool_input) : undefined, error });
    pending[tool] = pending[tool] ?? now.toISOString();
    fs.writeFileSync(pendingFile, JSON.stringify(pending));
  } else if (pending[tool]) {
    const minutes = Math.round((now.getTime() - Date.parse(pending[tool])) / 6000) / 10;
    write({ at: now.toISOString(), kind: 'recovered', tool, minutes });
    delete pending[tool];
    fs.writeFileSync(pendingFile, JSON.stringify(pending));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) await main().catch(() => {});
