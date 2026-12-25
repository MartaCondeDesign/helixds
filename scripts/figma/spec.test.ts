import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, scaffold, KNOWN } from './spec.ts';

test('figma:spec --check: every spec gap is known, and every known one still open', () => {
  const { gaps, builder } = check();
  assert.deepEqual(gaps.filter(g => !(g in KNOWN)), []);
  assert.deepEqual(Object.keys(KNOWN).filter(k => !gaps.includes(k)), []);
  assert.ok(builder.includes('RadioGroup: no axis options'), 'a list-count axis is not a spec axis: the builder draws every count');
});

test('figma:spec --check: every core component has a spec, the ones not done yet aside', () => {
  const { noSpec, specced } = check();
  assert.deepEqual(noSpec, []);
  assert.deepEqual(specced, []);
});

test('figma:spec <Name> writes every Figma VARIANT as an axis and renders every optional part', () => {
  const s = scaffold('DatePicker', { over: true }); // every core component has a spec now: written again, as for a new one
  assert.match(s, /axes: \{ invalid: \['false', 'true'\], disabled: \['false', 'true'\], fullWidth: \['false', 'true'\] \}/);
  assert.match(s, /states: \['default', 'hover', 'focus', 'open'\]/);
  assert.match(s, /blueprintArgs: \{[^}]*errorMessage: 'Error message'/);
  assert.match(s, /'\(root\)': \{ part: 'date-picker-root' \}/);
});

test('a list-count axis gets no axis and no arg, and an existing spec is refused', () => {
  assert.match(scaffold('Chart', { over: true }), /series is a list-count axis/);
  assert.doesNotMatch(scaffold('Chart', { over: true }), /series: v\.|series: \[/);
  assert.throws(() => scaffold('Combobox'), /already has a spec/);
});
