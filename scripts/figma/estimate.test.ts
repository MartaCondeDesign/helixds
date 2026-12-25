import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { BUDGET_MIN, blockers, estimate, pace, verdict } from './estimate.ts';

const file = (builds: object[]) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'speed-')), 'a.json'); fs.writeFileSync(f, JSON.stringify({ builds })); return f; };
const p = pace(file([
  { phase: 'figma', activeSec: 600, figmaCalls: 10 }, { phase: 'figma', activeSec: 1200, figmaCalls: 20 },
  { phase: 'figma', activeSec: 1800, figmaCalls: 30 }, { phase: 'code', activeSec: 999, figmaCalls: 0 },
]))!;

test('the pace comes from the recorded Figma builds, never from a typed number', () => {
  assert.equal(p.secPerCall, 60);
  assert.equal(p.handMin, 20);
  assert.equal(p.builds, 3);
  assert.equal(pace(file([])), null);
});

test('a ready component is its calls at that pace; one with gaps costs a build by hand', () => {
  assert.deepEqual([estimate({ status: 'ready', calls: 2 }, p).minutes, estimate({ status: 'ready', calls: 2 }, p).fits], [2, true]);
  assert.equal(estimate({ status: 'ready', calls: 6 }, p).fits, false, `over ${BUDGET_MIN} minutes`);
  assert.deepEqual([estimate({ status: 'gaps', calls: 1 }, p).minutes, estimate({ status: 'gaps', calls: 1 }, p).fits], [20, false]);
});

test('every gap falls into a kind with its generic fix, whatever the component', () => {
  const kinds = blockers([
    'X is used inside Y and isn\'t in Figma yet: build X first',
    'size=s: the blueprint has no avatars — add the axis to the spec',
    'TEXT label: no layer a-label in the blueprint — render that part',
    'options: a list-count axis with no item component — name it in the contract\'s figma.childProps.options',
    'layout: a-label fontSize: Figma none ≠ code 12 (primitive.fontSize.s)',
    'no variant to build',
  ]).map(b => b.kind);
  assert.deepEqual(kinds, ['child', 'item', 'axis', 'part', 'token']);
  assert.match(verdict({ status: 'gaps', calls: 1, gaps: ['TEXT x: no layer y in the blueprint'], findings: [] }, p), /over the 5-minute goal[\s\S]*part \(1\): render the part/);
  assert.match(verdict({ status: 'ready', calls: 1, gaps: [], findings: [] }, p), /within the 5-minute goal/);
});
