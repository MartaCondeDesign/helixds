/**
 * Component dependency graph — who uses whom, read from the code and the contracts.
 *
 * Nothing here is hand-written: every edge is derived, so it can't go stale.
 *   instance  — a component's own implementation renders another Helix component (`<Icon>` in Button.tsx),
 *               or imports code from it (AppShell's nav context in SideNav). Read from the AST of
 *               packages/core/src/{components,layout}/<Name>/*.tsx?, never from a regex.
 *   slot      — a prop whose content is another component, from the contract's `figma.childProps`
 *               (PageHeader.actions → Button, CheckboxGroup.options → Checkbox).
 *   example   — another component rendered in this component's own story file (Card's stories showing Badge).
 *   composition — a Pages/ or Patterns story that renders the component (Team Dashboard → Card).
 * A child named in childProps that isn't a Helix component on its own (MenuItem, ChartTooltip) — or a
 * second export of the same folder (TableCell) — is a subcomponent, not a dependency.
 *
 * `impact` is the transitive closure of the reverse instance + slot edges: every component a change
 * here can reach — the ones that may drop from stable to beta with it (ADR-005 › Status).
 *
 * Consumed by scripts/generate-component-manifest.ts (`dependsOn`, `dependents`, `subcomponents`, `impact`
 * on each manifest entry). Tests: scripts/component-dependencies.test.ts (`pnpm test:dependencies`).
 */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';

export type Edge = { component: string; count: number };
export type SlotEdge = { component: string; props: string[] };
export type CompositionEdge = { story: string; title: string; kind: 'page' | 'pattern'; count: number };

export type ComponentDependencies = {
  /** What this component needs. */
  dependsOn: { instances: Edge[]; slots: SlotEdge[]; examples: Edge[] };
  /** Who needs this component. */
  dependents: { instances: Edge[]; slots: SlotEdge[]; examples: Edge[]; compositions: CompositionEdge[] };
  /** Parts that belong to this component and aren't Helix components on their own. */
  subcomponents: string[];
  /** Every component reached through reverse instance + slot edges, transitively. */
  impact: string[];
};

type Graph = Record<string, ComponentDependencies>;

const SOURCE_RE = /\.tsx?$/;
const SKIP_RE = /\.(doc|types|test|stories)\.tsx?$/;

const listFiles = (dir: string): string[] =>
  !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? listFiles(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);

const parse = (file: string) =>
  ts.createSourceFile(file, fs.readFileSync(file, 'utf-8'), ts.ScriptTarget.Latest, true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

/** Value imports of a file: local identifier → module specifier (type-only imports are skipped). */
function valueImports(source: ts.SourceFile): Map<string, string> {
  const out = new Map<string, string>();
  for (const stmt of source.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    const clause = stmt.importClause;
    if (!clause || clause.isTypeOnly) continue;
    const from = stmt.moduleSpecifier.text;
    if (clause.name) out.set(clause.name.text, from);
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) if (!el.isTypeOnly) out.set(el.name.text, from);
    }
  }
  return out;
}

/** How many times each identifier is used as a JSX tag (`<Icon …>` / `<Icon />`). */
function jsxTagCounts(source: ts.SourceFile): Map<string, number> {
  const counts = new Map<string, number>();
  const visit = (node: ts.Node) => {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ts.isIdentifier(node.tagName)) {
      const name = node.tagName.text;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return counts;
}

/** packages/core/src/index.ts: exported identifier → the component folder it comes from. */
function exportOwners(indexPath: string): Map<string, string> {
  const owners = new Map<string, string>();
  for (const stmt of parse(indexPath).statements) {
    if (!ts.isExportDeclaration(stmt) || stmt.isTypeOnly || !stmt.moduleSpecifier || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    const match = stmt.moduleSpecifier.text.match(/^\.\/(?:components|layout)\/([^/]+)/);
    if (!match || !stmt.exportClause || !ts.isNamedExports(stmt.exportClause)) continue;
    for (const el of stmt.exportClause.elements) owners.set(el.name.text, match[1]!);
  }
  return owners;
}

const bump = (map: Map<string, number>, key: string, by: number) => map.set(key, (map.get(key) ?? 0) + by);
const toEdges = (map: Map<string, number>): Edge[] =>
  [...map].map(([component, count]) => ({ component, count })).sort((a, b) => a.component.localeCompare(b.component));

export function computeDependencies(root: string, components: { name: string; category: 'core' | 'layout' }[]): Graph {
  const names = new Set(components.map(c => c.name));
  const owners = exportOwners(path.join(root, 'packages/core/src/index.ts'));
  const ownerOf = (identifier: string) => owners.get(identifier) ?? (names.has(identifier) ? identifier : undefined);

  const instances = new Map<string, Map<string, number>>();
  const examples = new Map<string, Map<string, number>>();
  const slots = new Map<string, Map<string, Set<string>>>();
  const subcomponents = new Map<string, Set<string>>();
  const compositions = new Map<string, CompositionEdge[]>();
  for (const name of names) {
    instances.set(name, new Map());
    examples.set(name, new Map());
    slots.set(name, new Map());
    subcomponents.set(name, new Set());
    compositions.set(name, []);
  }

  // Subcomponents from index.ts: a folder exporting more than its own name (Table → TableCell…).
  for (const [identifier, owner] of owners) {
    if (identifier !== owner && names.has(owner) && /^[A-Z]/.test(identifier) && !identifier.endsWith('Doc')
        && !/^[A-Z0-9_]+$/.test(identifier)) {
      subcomponents.get(owner)!.add(identifier);
    }
  }

  // 1. instance — the implementation's own files.
  for (const { name, category } of components) {
    const folder = path.join(root, 'packages/core/src', category === 'layout' ? 'layout' : 'components', name);
    for (const file of listFiles(folder).filter(f => SOURCE_RE.test(f) && !SKIP_RE.test(f))) {
      const source = parse(file);
      const tags = jsxTagCounts(source);
      for (const [identifier, from] of valueImports(source)) {
        if (!from.startsWith('.')) continue;
        const resolved = path.resolve(path.dirname(file), from);
        const rel = path.relative(path.join(root, 'packages/core/src'), resolved).split(path.sep);
        const target = (rel[0] === 'components' || rel[0] === 'layout') ? rel[1] : undefined;
        if (!target || target === name || !names.has(target)) continue;
        // A rendered tag counts once per use; a non-rendered import (context, helper) still is a dependency.
        bump(instances.get(name)!, target, tags.get(identifier) ?? 0);
      }
    }
  }

  // 2. slot — contract figma.childProps.
  for (const { name } of components) {
    const contract = JSON.parse(fs.readFileSync(path.join(root, 'contracts/components', `${name}.json`), 'utf-8'));
    const childProps: Record<string, { component: string }[]> = contract.figma?.childProps ?? {};
    for (const [prop, children] of Object.entries(childProps)) {
      for (const { component } of children) {
        const owner = ownerOf(component);
        if (!owner || owner === name) {
          subcomponents.get(name)!.add(component);
          continue;
        }
        const bucket = slots.get(name)!;
        if (!bucket.has(owner)) bucket.set(owner, new Set());
        bucket.get(owner)!.add(prop);
      }
    }
  }

  // 3. example + composition — Storybook stories, through their `@helixds/react` imports.
  const storiesDir = path.join(root, 'apps/storybook/stories');
  const helixTags = (file: string) => {
    const source = parse(file);
    const tags = jsxTagCounts(source);
    const used = new Map<string, number>();
    for (const [identifier, from] of valueImports(source)) {
      if (from !== '@helixds/react') continue;
      const owner = ownerOf(identifier);
      const count = tags.get(identifier) ?? 0;
      if (owner && count > 0) bump(used, owner, count);
    }
    return { source, used };
  };

  for (const { name, category } of components) {
    const file = path.join(storiesDir, category === 'layout' ? 'Layout' : 'Components', `${name}.stories.tsx`);
    if (!fs.existsSync(file)) continue;
    for (const [owner, count] of helixTags(file).used) if (owner !== name) bump(examples.get(name)!, owner, count);
  }

  for (const file of fs.readdirSync(storiesDir).filter(f => f.endsWith('.stories.tsx'))) {
    const full = path.join(storiesDir, file);
    const { source, used } = helixTags(full);
    const title = source.text.match(/title:\s*'([^']+)'/)?.[1];
    if (!title) continue;
    const kind = title.startsWith('Pages/') ? 'page' : title.startsWith('Patterns') ? 'pattern' : null;
    if (!kind) continue; // Metrics/, Changelog, Getting Started… are docs pages, not compositions.
    for (const [owner, count] of used) {
      compositions.get(owner)!.push({ story: path.relative(root, full), title, kind, count });
    }
  }

  // Assemble both directions.
  const graph: Graph = {};
  for (const name of [...names].sort((a, b) => a.localeCompare(b))) {
    graph[name] = {
      dependsOn: {
        instances: toEdges(instances.get(name)!),
        slots: [...slots.get(name)!].map(([component, props]) => ({ component, props: [...props].sort() }))
          .sort((a, b) => a.component.localeCompare(b.component)),
        examples: toEdges(examples.get(name)!),
      },
      dependents: { instances: [], slots: [], examples: [], compositions: compositions.get(name)!
        .sort((a, b) => a.title.localeCompare(b.title)) },
      subcomponents: [...subcomponents.get(name)!].sort((a, b) => a.localeCompare(b)),
      impact: [],
    };
  }
  for (const [name, entry] of Object.entries(graph)) {
    for (const { component, count } of entry.dependsOn.instances) graph[component]!.dependents.instances.push({ component: name, count });
    for (const { component, props } of entry.dependsOn.slots) graph[component]!.dependents.slots.push({ component: name, props });
    for (const { component, count } of entry.dependsOn.examples) graph[component]!.dependents.examples.push({ component: name, count });
  }

  // impact — transitive reverse closure over instance + slot edges.
  for (const [name, entry] of Object.entries(graph)) {
    const seen = new Set<string>();
    const queue = [...entry.dependents.instances, ...entry.dependents.slots].map(e => e.component);
    while (queue.length) {
      const next = queue.shift()!;
      if (next === name || seen.has(next)) continue;
      seen.add(next);
      const deps = graph[next]!.dependents;
      queue.push(...deps.instances.map(e => e.component), ...deps.slots.map(e => e.component));
    }
    entry.impact = [...seen].sort((a, b) => a.localeCompare(b));
  }
  return graph;
}
