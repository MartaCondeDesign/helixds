// Tests the Claude Code owner-gate hook (scripts/claude-owner-gate-hook.mjs) the way Claude Code calls it: a
// PreToolUse payload on stdin, a decision on stdout. Run: pnpm test:owner-gate-hook
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

// The hooks record a trace of what they catch (scripts/hook-trace.mjs) — not from tests.
process.env.HELIX_TRACES = 'off';

const root = path.resolve(import.meta.dirname, '..');
const hook = path.join(root, 'scripts/claude-owner-gate-hook.mjs');

function runHook(tool_name, tool_input) {
  const out = execFileSync('node', [hook], { input: JSON.stringify({ tool_name, tool_input }) }).toString().trim();
  return out ? JSON.parse(out).hookSpecificOutput : null;
}
const asks = (tool, input) => runHook(tool, input)?.permissionDecision === 'ask';

describe('claude-owner-gate-hook', () => {
  it('asks the owner before an edit to tokens.json, naming the governance rule', () => {
    const result = runHook('Edit', { file_path: `${root}/packages/tokens/src/tokens.json`, old_string: 'a', new_string: 'b' });
    assert.equal(result.permissionDecision, 'ask');
    assert.match(result.permissionDecisionReason, /owner approval/);
    assert.match(result.permissionDecisionReason, /CLAUDE.md › Governance/);
  });

  it('asks before the dark theme or the resolver changes too', () => {
    assert.ok(asks('Edit', { file_path: `${root}/packages/tokens/src/tokens.dark.json` }));
    assert.ok(asks('Write', { file_path: `${root}/packages/tokens/src/helix.resolver.json` }));
    assert.ok(asks('Bash', { command: "sed -i 's/a/b/' packages/tokens/src/tokens.dark.json" }));
  });

  it('asks before a contract or the prop map changes, by any editing tool', () => {
    assert.ok(asks('Write', { file_path: `${root}/contracts/components/Button.json`, content: '{}' }));
    assert.ok(asks('MultiEdit', { file_path: 'contracts/components/Modal.json', edits: [] }));
    assert.ok(asks('Edit', { file_path: `${root}/.ai/maps/prop-map.md` }));
  });

  it('lets everything else through — components, generated maps, other JSON', () => {
    assert.equal(runHook('Edit', { file_path: `${root}/packages/core/src/components/Button/Button.tsx` }), null);
    assert.equal(runHook('Write', { file_path: `${root}/contracts/manifest.json` }), null);
    assert.equal(runHook('Write', { file_path: `${root}/.ai/maps/figma-map.md` }), null);
    assert.equal(runHook('Write', { file_path: `${root}/packages/tokens/dist/tokens.json` }), null);
    assert.equal(runHook('Read', { file_path: `${root}/packages/tokens/src/tokens.json` }), null);
  });

  it('asks before the repo CLIs that write a gated file', () => {
    assert.ok(asks('Bash', { command: 'pnpm token:add semantic.color.text.neutral.lightest "{primitive.color.gray.500}" --type color' }));
    assert.ok(asks('Bash', { command: 'pnpm contract Spinner' }));
  });

  it('asks before a shell command that writes a gated file', () => {
    assert.ok(asks('Bash', { command: "sed -i 's/600/700/' packages/tokens/src/tokens.json" }));
    assert.ok(asks('Bash', { command: 'jq . x.json > contracts/components/Button.json' }));
    assert.ok(asks('Bash', { command: 'git checkout -- .ai/maps/prop-map.md' }));
    assert.ok(asks('Bash', { command: "python3 - <<'EOF'\nopen('packages/tokens/src/tokens.json','w').write('{}')\nEOF" }));
  });

  it('judges an inline script by what it writes, not by the paths its text mentions', () => {
    // Caught in a real session: a script editing the contract hook, whose doc comment names contracts/components/*.json.
    const editsOtherFile = "python3 - <<'EOF'\np='scripts/claude-contract-hook.mjs'; s=open(p).read()\ns=s.replace('x', ' * contracts/components/*.json, tokens.json')\nopen(p,'w').write(s)\nEOF";
    assert.equal(runHook('Bash', { command: editsOtherFile }), null);
    assert.ok(asks('Bash', { command: `node -e "require('fs').writeFileSync('contracts/components/Button.json', '{}')"` }));
    assert.ok(asks('Bash', { command: "python3 -c \"open('.ai/maps/prop-map.md','a').write('x')\"" }));
  });

  it('never asks to read one, or to commit a message that names one', () => {
    assert.equal(runHook('Bash', { command: 'cat packages/tokens/src/tokens.json | jq .semantic' }), null);
    assert.equal(runHook('Bash', { command: 'grep -n "x => y" .ai/maps/prop-map.md 2>&1 | head' }), null);
    assert.equal(runHook('Bash', { command: 'git diff contracts/components/Button.json' }), null);
    assert.equal(runHook('Bash', { command: 'git commit -m "Button: tokens.json -> new hover token"' }), null);
    assert.equal(runHook('Bash', { command: 'pnpm verify:contract' }), null);
  });

  it('in an app, asks before Helix itself is patched in place', () => {
    const result = runHook('Edit', { file_path: '/work/my-app/node_modules/@helixds/react/dist/index.js' });
    assert.equal(result.permissionDecision, 'ask');
    assert.match(result.permissionDecisionReason, /forks the design system/);
    assert.ok(asks('Write', { file_path: '/work/my-app/patches/@helixds__react@0.1.0.patch' }));
    assert.ok(asks('Bash', { command: 'pnpm patch @helixds/react' }));
    assert.ok(asks('Bash', { command: "sed -i 's/4px/6px/' node_modules/@helixds/react/dist/globals.css" }));
    assert.equal(runHook('Bash', { command: 'cat node_modules/@helixds/react/dist/contracts/Button.json' }), null);
    assert.equal(runHook('Edit', { file_path: '/work/my-app/src/App.tsx' }), null);
  });

  it('fails open on a payload it cannot read', () => {
    const out = execFileSync('node', [hook], { input: 'not json' }).toString().trim();
    assert.equal(out, '');
  });

  it('asks before writing a Figma batch plan (.ai/figma-batch.json), by Write or by a shell command', () => {
    assert.ok(asks('Write', { file_path: `${root}/.ai/figma-batch.json`, content: '{}' }));
    assert.ok(asks('Bash', { command: `echo '{}' > .ai/figma-batch.json` }));
  });
});
