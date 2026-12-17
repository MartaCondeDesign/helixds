#!/usr/bin/env node
/**
 * One Figma script at a time (.claude/settings.json, PreToolUse + PostToolUse on the Figma MCP's `use_figma`).
 * The MCP loses `use_figma` calls sent in parallel (.ai/skills/components-to-figma.md → "Common API errors", the
 * last row): a batch of writes comes back with some of them never applied, and the agent only finds out later.
 * PreToolUse takes a lock for the session (an exclusive file create, so two calls started together can't both
 * get it) and stops a second call while the first one is still running; PostToolUse releases it. A lock older than
 * STALE_MS is ignored (a call that never reported back must not block the next one). Fails open: a payload it
 * can't read lets the call through.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deny, readPayload } from './hook-io.mjs';

const STALE_MS = 120_000;

const payload = await readPayload();
if (!payload || !/use_figma$/.test(String(payload.tool_name ?? ''))) process.exit(0);
const session = String(payload.session_id ?? 'default').replace(/[^\w-]/g, '');
const dir = process.env.HELIX_FIGMA_LOCK_DIR ?? os.tmpdir();
const lock = path.join(dir, `helix-figma-inflight-${session}.json`);
const event = String(payload.hook_event_name ?? (payload.tool_response !== undefined ? 'PostToolUse' : 'PreToolUse'));
const id = String(payload.tool_use_id ?? '');

if (/^Post/.test(event)) {
  try { const held = JSON.parse(fs.readFileSync(lock, 'utf8')); if (!id || !held.id || held.id === id) fs.rmSync(lock); } catch {}
  process.exit(0);
}

const take = () => { const fd = fs.openSync(lock, 'wx'); fs.writeSync(fd, JSON.stringify({ id, at: Date.now() })); fs.closeSync(fd); };
try { take(); process.exit(0); } catch (e) { if (e?.code !== 'EEXIST') process.exit(0); }
let held = {};
try { held = JSON.parse(fs.readFileSync(lock, 'utf8')); } catch {}
if (!held.at || Date.now() - held.at > STALE_MS) { try { fs.rmSync(lock); take(); } catch {} process.exit(0); }

console.log(JSON.stringify(deny(payload, [
  'Another use_figma call of this session is still running. The Figma MCP loses use_figma calls sent in parallel',
  '(.ai/skills/components-to-figma.md → "Common API errors", last row), so this one was not sent.',
  'Wait for the running call\'s result, then send this script again on its own: one use_figma call per message.',
].join(' '))));
