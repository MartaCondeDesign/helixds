/**
 * Tests for scripts/check-impact.ts — fake "before/after" sources built from the real files, so no git state
 * is needed and each case changes exactly one thing. Run: pnpm test:impact
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { changedComponents, formatImpact, impactOf, loadManifest, type ChangeSource } from './check-impact';

const root = path.resolve(import.meta.dirname, '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf-8');
const components = loadManifest();

/** Everything as it is now, except `edits` (file → new content) on the "after" side. */
function source(edits: Record<string, string>): ChangeSource {
  return { files: Object.keys(edits), before: read, after: f => (f in edits ? edits[f]! : read(f)) };
}
const names = (s: ChangeSource) => changedComponents(s, components).map(c => c.name);

test('a component token change reaches everything that renders it', () => {
  const tokens = JSON.parse(read('packages/tokens/src/tokens.json'));
  tokens.component.iconButton.__probe = { $type: 'dimension', $value: { value: 1, unit: 'px' } };
  const changed = changedComponents(source({ 'packages/tokens/src/tokens.json': JSON.stringify(tokens) }), components);
  assert.deepEqual(changed.map(c => c.name), ['IconButton']);
  const [entry] = impactOf(changed, components);
  assert.ok(entry!.impact.some(i => i.name === 'Modal'));
  assert.match(formatImpact([entry!]), /IconButton — tokens \(component\.iconButton\)/);
});

test('a token key that names no component goes to every component it prefixes (radio)', () => {
  const tokens = JSON.parse(read('packages/tokens/src/tokens.json'));
  tokens.component.radio.__probe = { $type: 'dimension', $value: { value: 1, unit: 'px' } };
  assert.deepEqual(names(source({ 'packages/tokens/src/tokens.json': JSON.stringify(tokens) })), ['RadioButton', 'RadioGroup']);
});

test('implementation code counts; its .doc.ts does not', () => {
  assert.deepEqual(names(source({ 'packages/core/src/components/Icon/Icon.tsx': read('packages/core/src/components/Icon/Icon.tsx') + '\n' })), ['Icon']);
  assert.deepEqual(names(source({ 'packages/core/src/components/Icon/Icon.doc.ts': '' })), []);
});

test('a contract change counts only when it changes what renders — not status or prose', () => {
  const contract = JSON.parse(read('contracts/components/Chip.json'));
  assert.deepEqual(names(source({ 'contracts/components/Chip.json': JSON.stringify({ ...contract, status: 'beta', purpose: 'x' }) })), []);
  contract.props.push({ name: 'probe', type: 'boolean', description: 'x' });
  assert.deepEqual(names(source({ 'contracts/components/Chip.json': JSON.stringify(contract) })), ['Chip']);
});

test('a CSS rule counts for the component whose anatomy part it targets', () => {
  const css = read('packages/core/src/globals.css');
  const part = JSON.parse(read('contracts/components/Badge.json')).anatomy[0].part;
  const edited = `${css}\n[data-helix-part="${part}"] { outline: 0; }\n`;
  assert.ok(names(source({ 'packages/core/src/globals.css': edited })).includes('Badge'));
});

test('nothing changed, nothing printed', () => {
  assert.deepEqual(names(source({})), []);
  assert.equal(formatImpact([]), '');
});
