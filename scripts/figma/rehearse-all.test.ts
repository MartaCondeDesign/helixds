import { test } from 'node:test';
import assert from 'node:assert/strict';
import { components, rehearseOne, table, type Row } from './rehearse-all.ts';

test('figma:rehearse covers every core component and no Layout one', () => {
  const names = components();
  assert.ok(names.includes('Combobox') && names.includes('Tabs'));
  for (const layout of ['AppShell', 'PageHeader', 'SideNav', 'TopBar']) assert.ok(!names.includes(layout), layout);
});

test('a component with a blueprint is rehearsed on the fake Figma', async () => {
  const r = await rehearseOne('Switch');
  assert.ok(r.status === 'ready' || r.status === 'gaps', r.status);
  assert.ok((r.variants ?? 0) > 0 && (r.calls ?? 0) > 0);
});

test('a component with no spec says what to add first', async () => {
  const r = await rehearseOne('Unspecced'); // every core component has a spec now: a name with none
  assert.equal(r.status, 'no-spec');
  assert.match(r.note ?? '', /expected-styles\.ts/);
});

test('the table names what to fix, ready rows stay empty', () => {
  const rows: Row[] = [
    { name: 'A', status: 'ready', variants: 4, calls: 1, gaps: [], findings: [] },
    { name: 'B', status: 'gaps', variants: 2, calls: 2, gaps: ['x | y'], findings: ['f1', 'f2', 'f3'] },
    { name: 'C', status: 'no-spec', gaps: [], findings: [], note: 'add a spec' },
  ];
  const t = table(rows);
  assert.match(t, /\| A \| ✓ ready \| 4 · 1 \|  \|  \|/);
  assert.match(t, /gap: x \\\| y<br>audit f1<br>audit f2<br>… 1 more/);
  assert.match(t, /\| C \| · no spec \|  \|  \| add a spec \|/);
  assert.match(t, /1 ready · 1 with gaps/);
});
