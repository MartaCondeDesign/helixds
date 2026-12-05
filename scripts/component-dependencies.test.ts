/**
 * Tests for scripts/component-dependencies.ts — run on the real repo, so a refactor that breaks how
 * imports, childProps or stories are read fails here, not silently in contracts/manifest.json.
 * Run: pnpm test:dependencies
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { computeDependencies } from './component-dependencies';

const root = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'contracts/manifest.json'), 'utf-8'));
const graph = computeDependencies(root, manifest.components.map((c: { name: string; category: 'core' | 'layout' }) =>
  ({ name: c.name, category: c.category })));
const names = (edges: { component: string }[]) => edges.map(e => e.component);

test('instance: a component rendering another through its own code', () => {
  assert.ok(names(graph.Button!.dependsOn.instances).includes('Icon'));
  assert.ok(names(graph.Modal!.dependsOn.instances).includes('Button'));
  assert.ok(graph.Modal!.dependsOn.instances.find(e => e.component === 'Button')!.count > 0);
});

test('instance: a non-rendered import (a context) is still a dependency, with count 0', () => {
  const appShell = graph.TopBar!.dependsOn.instances.find(e => e.component === 'AppShell');
  assert.ok(appShell, 'TopBar imports AppShell’s nav context');
  assert.equal(appShell.count, 0);
});

test('slot: read from the contract figma.childProps', () => {
  const slot = graph.PageHeader!.dependsOn.slots.find(e => e.component === 'Button');
  assert.deepEqual(slot?.props, ['actions']);
  assert.ok(names(graph.CheckboxGroup!.dependsOn.slots).includes('Checkbox'));
});

test('subcomponent: a child that is not a Helix component of its own, or a second export of the folder', () => {
  assert.ok(graph.Menu!.subcomponents.includes('MenuItem'));
  assert.ok(graph.Chart!.subcomponents.includes('ChartTooltip'));
  assert.ok(graph.Table!.subcomponents.includes('TableCell'));
  assert.ok(!graph.Table!.subcomponents.includes('Table'));
});

test('composition: Pages/ and Patterns stories, never docs pages', () => {
  const titles = graph.Card!.dependents.compositions.map(c => c.title);
  assert.ok(titles.includes('Pages/Team Dashboard'));
  for (const entry of Object.values(graph)) {
    for (const c of entry.dependents.compositions) assert.ok(c.kind === 'page' || c.kind === 'pattern', c.title);
  }
});

test('no self edges, and every dependsOn has its mirror in dependents', () => {
  for (const [name, entry] of Object.entries(graph)) {
    for (const kind of ['instances', 'slots', 'examples'] as const) {
      for (const edge of entry.dependsOn[kind]) {
        assert.notEqual(edge.component, name, `${name} depends on itself (${kind})`);
        assert.ok(names(graph[edge.component]!.dependents[kind]).includes(name), `${edge.component}.dependents.${kind} misses ${name}`);
      }
    }
  }
});

test('impact: transitive reverse closure — changing Icon reaches what renders a component that renders Icon', () => {
  const impact = graph.Icon!.impact;
  assert.ok(impact.includes('Button'));
  assert.ok(impact.includes('Modal'), 'Modal → Button → Icon');
  assert.ok(!impact.includes('Icon'));
});

test('the manifest carries the graph as generated (run pnpm docs:manifest if this fails)', () => {
  for (const entry of manifest.components) {
    const { dependsOn, dependents, subcomponents, impact } = graph[entry.name]!;
    assert.deepEqual({ dependsOn: entry.dependsOn, dependents: entry.dependents, subcomponents: entry.subcomponents, impact: entry.impact },
      { dependsOn, dependents, subcomponents, impact }, entry.name);
  }
});
