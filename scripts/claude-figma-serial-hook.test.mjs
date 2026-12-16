// Tests the one-Figma-call-at-a-time hook (scripts/claude-figma-serial-hook.mjs) the way Claude Code calls it:
// PreToolUse / PostToolUse payloads for the Figma MCP's use_figma on stdin. Run: pnpm test:figma-serial-hook
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const hook = path.join(root, 'scripts/claude-figma-serial-hook.mjs');
const TOOL = 'mcp__claude_ai_Figma__use_figma';
const lockDir = fs.mkdtempSync(path.join(os.tmpdir(), 'helix-serial-'));
const env = { ...process.env, HELIX_FIGMA_LOCK_DIR: lockDir };

const payload = (event, id, extra = {}) => JSON.stringify({ session_id: 's1', hook_event_name: event, tool_name: TOOL, tool_use_id: id, tool_input: { fileKey: 'K', code: 'return 1' }, ...extra });
function run(event, id, extra) {
  const out = execFileSync('node', [hook], { input: payload(event, id, extra), env }).toString().trim();
  return out ? JSON.parse(out) : null;
}
const denied = (r) => r?.hookSpecificOutput?.permissionDecision === 'deny';
const lockFile = path.join(lockDir, 'helix-figma-inflight-s1.json');

describe('claude-figma-serial-hook', () => {
  it('lets one call through, stops a second while the first runs, and frees it after', () => {
    assert.equal(run('PreToolUse', 'a'), null);
    const second = run('PreToolUse', 'b');
    assert.ok(denied(second), 'a parallel call is stopped');
    assert.match(second.hookSpecificOutput.permissionDecisionReason, /one use_figma call per message/);
    assert.equal(run('PostToolUse', 'a', { tool_response: 'ok' }), null);
    assert.equal(run('PreToolUse', 'b'), null, 'the next call goes once the first reported back');
    run('PostToolUse', 'b', { tool_response: 'ok' });
    assert.ok(!fs.existsSync(lockFile));
  });

  it('two calls started at the same moment: exactly one gets through', async () => {
    const start = (id) => new Promise(res => {
      const p = spawn('node', [hook], { env });
      let out = ''; p.stdout.on('data', d => (out += d)); p.on('close', () => res(out.trim() ? JSON.parse(out) : null));
      p.stdin.end(payload('PreToolUse', id));
    });
    const results = await Promise.all(['x', 'y', 'z'].map(start));
    assert.equal(results.filter(r => !denied(r)).length, 1);
    fs.rmSync(lockFile);
  });

  it('ignores a stale lock (a call that never reported back) and other tools and sessions', () => {
    fs.writeFileSync(lockFile, JSON.stringify({ id: 'old', at: Date.now() - 10 * 60_000 }));
    assert.equal(run('PreToolUse', 'c'), null);
    assert.equal(run('PreToolUse', 'd', { session_id: 's2' }), null, 'another session has its own lock');
    assert.equal(run('PreToolUse', 'e', { tool_name: 'mcp__claude_ai_Figma__get_screenshot' }), null);
    run('PostToolUse', 'c', { tool_response: 'ok' });
    run('PostToolUse', 'd', { session_id: 's2', tool_response: 'ok' });
  });

  it('a post for another call never frees the running one', () => {
    assert.equal(run('PreToolUse', 'f'), null);
    run('PostToolUse', 'other', { tool_response: 'ok' });
    assert.ok(denied(run('PreToolUse', 'g')));
    run('PostToolUse', 'f', { tool_response: 'ok' });
  });

  it('fails open on a payload it cannot read', () => {
    assert.equal(execFileSync('node', [hook], { input: 'not json', env }).toString().trim(), '');
  });
});
