/**
 * `pnpm test:brief` — `pnpm helix brief` and `pnpm contract --like / --archetype` on the real repo.
 * The brief must carry what an agent used to open ~10 files for; the template must copy the sibling's shared props
 * exactly (the point is that they come out identical) and leave TODOs for the rest — and never write with --dry-run.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { brief, formatBrief } from './component-brief.ts';

const root = path.resolve(import.meta.dirname, '..');
const contract = (n: string) => JSON.parse(fs.readFileSync(path.join(root, `contracts/components/${n}.json`), 'utf8'));

test('brief: one read with the contract, tokens, patterns, family, Figma table and files', () => {
  const b = brief('switch');
  assert.ok(!('error' in b));
  if ('error' in b) return;
  assert.equal(b.name, 'Switch');
  assert.deepEqual(b.props.map((p: { name: string }) => p.name), contract('Switch').props.map((p: { name: string }) => p.name));
  assert.ok(b.tokens.some(t => t.cssVar === '--helix-switch-thumb-fill' && t.aliases === 'semantic.color.text.inverse'), 'component tokens with their alias');
  assert.ok(b.patterns.some(p => p.name === 'disabled-state'), 'patterns that list it');
  assert.equal(b.figmaPattern?.id, 'checkable');
  assert.equal(b.archetype?.family, 'form-selection');
  assert.ok(b.archetype?.rules.some((r: string) => r.includes('`Switch`')), 'family rules that name it');
  assert.match(b.figmaTable ?? '', /\| `label` \|/);
  assert.ok(b.files.includes('contracts/components/Switch.json'));
  const text = formatBrief(b);
  for (const h of ['## Props', '## Its tokens', '## Patterns', '## Family: form-selection', '## Code → Figma', '## Where it stands', '## Files']) assert.ok(text.includes(h), h);
  assert.match(JSON.stringify(brief('Nope')), /No component named/);
});

test('contract --like copies the shared props exactly and renames the parts', () => {
  const out = execFileSync('pnpm', ['-s', 'tsx', 'scripts/contract-cli.ts', 'DateField', '--like', 'Input', '--dry-run'], { cwd: root, encoding: 'utf8' });
  const c = JSON.parse(out);
  assert.equal(c.archetype, contract('Input').archetype);
  const input = contract('Input');
  for (const n of ['label', 'hideLabel', 'required', 'description', 'errorMessage', 'invalid', 'disabled', 'fullWidth']) {
    const mine = c.props.find((p: { name: string }) => p.name === n), theirs = input.props.find((p: { name: string }) => p.name === n);
    assert.deepEqual({ ...mine, description: undefined }, { ...theirs, description: undefined }, n);
  }
  assert.ok(c.anatomy.every((a: { part: string }) => a.part.startsWith('date-field-')), 'parts renamed');
  assert.deepEqual(c.figma.states, input.figma.states);
  assert.match(c.purpose, /^TODO:/);
  assert.ok(!fs.existsSync(path.join(root, 'contracts/components/DateField.json')), '--dry-run writes nothing');
});

test('contract --archetype alone: what the family shares', () => {
  const c = JSON.parse(execFileSync('pnpm', ['-s', 'tsx', 'scripts/contract-cli.ts', 'Banner', '--archetype', 'feedback-status', '--dry-run'], { cwd: root, encoding: 'utf8' }));
  assert.equal(c.archetype, 'feedback-status');
  assert.ok(c.tokenPolicy?.allowed?.length);
  assert.ok(c.neverUseFor[0].startsWith('TODO:'));
});
