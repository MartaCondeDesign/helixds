// Tests the session error trace (scripts/claude-error-trace-hook.mjs) and its monthly report (scripts/eval-errors.mjs)
// the way Claude Code calls the hook: PostToolUse / PostToolUseFailure payloads on stdin. Run: pnpm test:error-trace-hook
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cleanError, commandOf, errorOf } from './claude-error-trace-hook.mjs';

const root = path.resolve(import.meta.dirname, '..');
const hook = path.join(root, 'scripts/claude-error-trace-hook.mjs');
const report = path.join(root, 'scripts/eval-errors.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helix-errors-'));
const env = { ...process.env, HELIX_ERRORS_DIR: dir, HELIX_ERRORS_STATE_DIR: dir, HELIX_TRACES: '' };
const run = (p) => execFileSync('node', [hook], { input: JSON.stringify({ session_id: 'sess1', ...p }), env }).toString();
const month = new Date().toISOString().slice(0, 7);
const lines = (session = 'sess1') => { try { return fs.readFileSync(path.join(dir, month, `${session}.jsonl`), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };

describe('claude-error-trace-hook', () => {
  it('keeps the first meaningful line of an error, without secrets or the home folder', () => {
    assert.equal(cleanError('Traceback\n  at foo (x.js:1)\nError: Cannot write to node with unloaded font "Inter Regular"'), 'Error: Cannot write to node with unloaded font "Inter Regular"');
    assert.ok(!cleanError(`failed with token ghp_${'a'.repeat(36)}`).includes('ghp_a'));
    assert.ok(cleanError(`Error: missing ${os.homedir()}/x`).includes('~/x'));
    assert.ok(cleanError('x'.repeat(1000)).length <= 240);
  });

  it('a command is its first words, never its arguments', () => {
    assert.equal(commandOf({ command: 'pnpm test:figma-build && git push' }), 'pnpm test:figma-build');
    assert.equal(commandOf({ command: 'curl -H "Authorization: Bearer x" https://a/b' }), 'curl');
  });

  it('tells an error from a result', () => {
    assert.equal(errorOf({ tool_response: 'ok' }), null);
    assert.equal(errorOf({ tool_response: { stdout: 'fine', exitCode: 0 } }), null);
    assert.match(errorOf({ tool_response: { isError: true, content: [{ type: 'text', text: 'Error: FILL can only be set on children of auto-layout frames' }] } }), /FILL can only/);
    assert.match(errorOf({ hook_event_name: 'PostToolUseFailure', error: 'Exit code 1\nnpm ERR! missing script' }), /missing script/);
  });

  it('writes an error, then how long until the same tool worked again', () => {
    run({ hook_event_name: 'PostToolUseFailure', tool_name: 'mcp__Figma__use_figma', tool_input: { code: 'secret code' }, error: 'Error: in set_layoutSizingHorizontal: FILL can only be set on children of auto-layout frames' });
    run({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'ls' }, tool_response: { stdout: 'a' } });
    run({ hook_event_name: 'PostToolUse', tool_name: 'mcp__Figma__use_figma', tool_input: { code: 'x' }, tool_response: '{"setId":"1:2"}' });
    const l = lines();
    assert.deepEqual(l.map(x => x.kind), ['error', 'recovered']);
    assert.equal(l[0].tool, 'mcp__Figma__use_figma');
    assert.ok(!JSON.stringify(l).includes('secret code'), 'never the code');
    assert.equal(typeof l[1].minutes, 'number');
  });

  it('a Bash failure records the command, one file per session', () => {
    run({ session_id: 'sess2', hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_input: { command: 'pnpm verify:tokens --strict' }, error: 'Exit code 1\n✗ 2 tokens fail' });
    assert.equal(lines('sess2')[0].command, 'pnpm verify:tokens');
  });

  it('HELIX_TRACES=off writes nothing; a bad payload never fails', () => {
    execFileSync('node', [hook], { input: JSON.stringify({ session_id: 'off', hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', error: 'x' }), env: { ...env, HELIX_TRACES: 'off' } });
    assert.equal(lines('off').length, 0);
    execFileSync('node', [hook], { input: 'not json', env });
  });

  it('eval:errors groups the month, most expensive first, and marks what the skill already knows', () => {
    const out = execFileSync('node', [report, month, '--json'], { env }).toString();
    const r = JSON.parse(out);
    assert.equal(r.sessions, 2);
    assert.equal(r.errors, 2);
    const figma = r.groups.find(g => g.tool === 'mcp__Figma__use_figma');
    assert.equal(figma.known, true, 'FILL on a non-auto-layout child is in the skill\'s table');
    assert.equal(r.groups.find(g => g.tool === 'Bash').known, false);
    execFileSync('node', [report, month], { env });
    const md = fs.readFileSync(path.join(dir, `${month}.md`), 'utf8');
    assert.match(md, /## Errors, most expensive first/);
    assert.match(md, /\*\*new\*\*/);
    assert.match(md, /## Proposals/);
  });

  it('a rerun keeps the proposals already written', () => {
    const file = path.join(dir, `${month}.md`);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/## Proposals[\s\S]*/, '## Proposals\n\n1. Check the font first.\n'));
    execFileSync('node', [report, month], { env });
    assert.match(fs.readFileSync(file, 'utf8'), /1\. Check the font first\./);
  });
});
