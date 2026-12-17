// The time per process on Metrics/AI/Speed: every moment after the first write belongs to one step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, classify, withSteps } from './eval-timeline.mjs';

const ev = (x, kind, label, more = {}) => ({ x: x * 1000, kind, label, sub: '', ok: true, ...more });
const code = {
  name: 'Alert', ttfw: 10000, total: 110000, gaps: [[12000, 20000, 1], [21000, 40000, 1], [41000, 50000, 1]],
  events: [
    ev(2, 'read', 'Read contracts/components/Toast.json'),
    ev(10, 'write', 'Write contracts/components/Alert.json'),
    ev(20, 'write', 'Write packages/core/src/components/Alert/Alert.tsx'),
    ev(40, 'write', 'Write apps/storybook/stories/Components/Alert.stories.tsx'),
    ev(50, 'write', 'Write packages/core/src/components/Alert/Alert.doc.ts'),
    ev(60, 'check', 'Bash pnpm a11y all Alert'),
    ev(90, 'write', 'Edit packages/core/src/components/Alert/Alert.tsx', { fix: true }),
  ],
};
const total = s => Object.values(s).reduce((a, b) => a + b, 0);

test('code: each file goes to its step, a fix after a check to checks, and it all adds up', () => {
  const s = buildSteps(code, 'code');
  assert.deepEqual(s, { contract: 2, component: 9, stories: 20, docs: 19, checks: 50, other: 0 });
  assert.equal(total(s), 100);
});

test("code: another component's file read as an example counts for what comes next, editing it is other work", () => {
  const s = buildSteps({ name: 'Alert', ttfw: 0, total: 40000, gaps: [], events: [
    ev(0, 'write', 'Bash packages/core/src/components/Toast/Toast.doc.ts'),
    ev(10, 'write', 'Write packages/core/src/components/Alert/Alert.doc.ts'),
    ev(20, 'write', 'Edit packages/core/src/components/Button/Button.tsx'),
    ev(30, 'figma', 'mcp__Figma__use_figma mcp__Figma__use_figma Inspect a slot', { sub: 'fg' }),
  ] }, 'code');
  assert.deepEqual(s, { contract: 0, component: 0, stories: 0, docs: 20, checks: 0, other: 20 });
});

test('figma: doc card, audit and design are told apart', () => {
  const s = buildSteps({
    name: 'Alert', ttfw: 0, total: 100000, gaps: [],
    events: [
      ev(0, 'figma', 'mcp__Figma__use_figma mcp__Figma__use_figma Create the Alert page and component set', { sub: 'fg' }),
      ev(40, 'figma', "mcp__Figma__use_figma mcp__Figma__use_figma Draw the Alert page's doc card", { sub: 'fg' }),
      ev(60, 'read', 'Read scripts/figma/audit-component.js'),
      ev(70, 'figma', 'mcp__Figma__use_figma mcp__Figma__use_figma Run the Helix audit on the Alert set', { sub: 'fg' }),
    ],
  }, 'figma');
  assert.deepEqual(s, { design: 40, docs: 20, review: 40 });
});

test('a build with no clock of its own gets no steps; one whose block is missing keeps what it had', () => {
  assert.equal(buildSteps({ ...code, ttfw: null }, 'code'), null);
  const html = `const DATA = ${JSON.stringify([code])};\n`;
  const b = { name: 'Alert', phase: 'code', ttfwSec: 10, activeSec: 110 };
  assert.equal(withSteps([b], html)[0].steps.docs, 19);
  assert.deepEqual(withSteps([{ ...b, activeSec: 5, steps: { docs: 1 } }], html)[0].steps, { docs: 1 });
});

test('an MCP tool named edit or write with no file is not a write, and never stops the recording', () => {
  assert.notEqual(classify('mcp__chat__edit_message', { message_id: 'x', text: 'y' }).kind, 'write');
  assert.deepEqual(classify('apply_patch', {}), { kind: 'write', sub: 'o', target: '' });
  assert.equal(classify('Edit', { file_path: 'packages/core/src/components/Button/Button.tsx' }).kind, 'write');
});
