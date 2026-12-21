/**
 * Tests for scripts/figma/diff.ts — snapshots built from the real .ai/figma-props.json with one thing changed, and
 * the real contracts (figma-map.json), so each case checks one grade. Run: pnpm test:figma-diff
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { diffSnapshots, formatChanges, loadExpected, type Snapshot } from './diff';

const root = path.resolve(import.meta.dirname, '../..');
const real: Snapshot = JSON.parse(fs.readFileSync(path.join(root, '.ai/figma-props.json'), 'utf-8')).components;
const expected = loadExpected();
const copy = (): Snapshot => JSON.parse(JSON.stringify(real));
const prop = (s: Snapshot, c: string, n: string) => s[c]!.properties.find(p => p.name === n)!;
const diff = (after: Snapshot, before: Snapshot = real) => diffSnapshots(before, after, expected);

test('the same snapshot has no changes', () => {
  assert.deepEqual(diff(copy()), []);
  assert.match(formatChanges([], 'x'), /no Figma property changed/);
});

test('a variant value removed is major and moves Figma away from the contract', () => {
  const after = copy();
  prop(after, 'Button', 'size').values = ['s', 'm'];
  const [c, ...rest] = diff(after);
  assert.equal(rest.length, 0);
  assert.deepEqual([c!.component, c!.property, c!.kind, c!.grade, c!.contract], ['Button', 'size', 'values-removed', 'major', 'away']);
  assert.match(formatChanges([c!], 'x'), /🔴 major {2}`size` values removed: `l` {2}✗ no longer matches the contract/);
});

test('putting the value back is minor and brings Figma closer to the contract', () => {
  const before = copy();
  prop(before, 'Button', 'size').values = ['s', 'm'];
  const [c] = diff(copy(), before);
  assert.deepEqual([c!.kind, c!.grade, c!.contract], ['values-added', 'minor', 'closer']);
});

test('only the order moved: patch, and the contract still matches', () => {
  const after = copy();
  prop(after, 'Button', 'size').values = ['l', 'm', 's'];
  const [c] = diff(after);
  assert.deepEqual([c!.kind, c!.grade, c!.contract], ['values-reordered', 'patch', 'still-ok']);
});

test('a renamed property is one major change, away from the contract', () => {
  const after = copy();
  prop(after, 'Button', 'fullWidth').name = 'Full width';
  const changes = diff(after);
  assert.equal(changes.length, 1);
  assert.deepEqual([changes[0]!.kind, changes[0]!.detail, changes[0]!.grade, changes[0]!.contract], ['property-renamed', '`fullWidth` → `Full width`', 'major', 'away']);
});

test('a type change is major', () => {
  const after = copy();
  Object.assign(prop(after, 'Button', 'disabled'), { type: 'BOOLEAN', values: undefined });
  const [c] = diff(after);
  assert.deepEqual([c!.kind, c!.grade, c!.contract], ['type-changed', 'major', 'away']);
});

test('the Figma-only state property is outside the contract', () => {
  const after = copy();
  prop(after, 'Button', 'state').values!.push('dragged');
  const [c] = diff(after);
  assert.deepEqual([c!.kind, c!.grade, c!.contract], ['values-added', 'minor', 'outside']);
});

test('a recreated component (new node id) is major; a removed one too', () => {
  const after = copy();
  after.Button!.nodeId = '999:1';
  delete after.Badge;
  const changes = diff(after);
  assert.deepEqual(changes.map(c => [c.component, c.kind, c.grade]), [['Badge', 'component-removed', 'major'], ['Button', 'component-recreated', 'major']]);
});

test('a new component is minor and says where it differs from its contract', () => {
  const before = copy();
  delete before.Button;
  const after = copy();
  prop(after, 'Button', 'variant').values = ['primary'];
  const [c] = diff(after, before);
  assert.deepEqual([c!.kind, c!.grade, c!.contract], ['component-added', 'minor', 'still-off']);
  assert.match(c!.detail, /differs from the contract on `variant`/);
});

test('--file with some components never reports the others as removed', () => {
  const after: Snapshot = { Button: copy().Button! };
  assert.deepEqual(diffSnapshots(real, after, expected, { only: Object.keys(after) }), []);
});
