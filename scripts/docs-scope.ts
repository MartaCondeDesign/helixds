/**
 * pnpm docs:scope [--check]
 *
 * Keeps docs/scope.md (what Helix covers, what it leaves out and what waits) true to the repo:
 *
 *   1. Rewrites the block between `<!-- helix:scope-covered:start -->` and `<!-- helix:scope-covered:end -->`
 *      from contracts/manifest.json: every component, grouped by its family (archetype). Never hand-edited.
 *   2. Checks that the "Huecos" table names exactly the archetype playbooks' `gaps` (.ai/maps/archetypes/*.md):
 *      a gap a contract cites and Helix doesn't have must say whether it's deferred or out of scope, and what
 *      to use today. A gap that's no longer in any playbook (it was built, or the contracts stopped citing it)
 *      must leave the table. Its decision column must be "Aplazado" or "Fuera de alcance": the owner's call.
 *   3. Checks that every public package (packages/{name}/package.json without `private`) is named in the
 *      "Cubierto" section, and every private one in "Aplazado", so a new package can't ship unclassified.
 *
 * Without --check it writes the block, then fails on 2 or 3. With --check (CI) it also fails when the block is
 * stale. Runs in pre-commit.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SCOPE = path.join(root, 'docs/scope.md');
const check = process.argv.includes('--check');

// The families in the order the page lists them, with their name in Spanish (scope.md is in Spanish).
const FAMILIES: Record<string, string> = {
  'actions-navigation': 'Acciones y navegación',
  'text-input': 'Escribir texto',
  'form-selection': 'Elegir en un formulario',
  'feedback-status': 'Mensajes y estado',
  'data-display': 'Mostrar datos y contenido',
  overlays: 'Capas superpuestas',
  layout: 'Estructura de página',
  foundation: 'Iconos y símbolos',
};

interface Entry { name: string; archetype?: string }

export function coveredBlock(components: Entry[]): string {
  const rows = ['| Familia | Componentes |', '|---|---|'];
  const known = new Set(Object.keys(FAMILIES));
  const unknown = components.filter(c => !c.archetype || !known.has(c.archetype)).map(c => c.name);
  if (unknown.length) throw new Error(`docs:scope: no family for ${unknown.join(', ')} (add it to FAMILIES).`);
  for (const [id, label] of Object.entries(FAMILIES)) {
    const names = components.filter(c => c.archetype === id).map(c => c.name).sort().map(n => `\`${n}\``);
    if (names.length) rows.push(`| ${label} (\`${id}\`) | ${names.join(', ')} |`);
  }
  return [`${components.length} componentes, todos en \`@helixds/react\`.`, '', ...rows].join('\n');
}

function section(md: string, heading: RegExp): string {
  const lines = md.split('\n');
  const start = lines.findIndex(l => /^## /.test(l) && heading.test(l));
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
}

function archetypeGaps(): Map<string, string[]> {
  const dir = path.join(root, '.ai/maps/archetypes');
  const gaps = new Map<string, string[]>();
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md'))) {
    const line = fs.readFileSync(path.join(dir, f), 'utf8').match(/^gaps:\s*\[(.*)\]\s*$/m);
    for (const g of (line?.[1] ?? '').split(',').map(s => s.trim()).filter(Boolean)) {
      gaps.set(g, [...(gaps.get(g) ?? []), f.replace(/\.md$/, '')]);
    }
  }
  return gaps;
}

function main(): void {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'contracts/manifest.json'), 'utf8'));
  const block = coveredBlock(manifest.components as Entry[]);
  const md = fs.readFileSync(SCOPE, 'utf8');
  const re = /(<!-- helix:scope-covered:start -->)([\s\S]*?)(<!-- helix:scope-covered:end -->)/;
  if (!re.test(md)) throw new Error('docs/scope.md has no helix:scope-covered markers.');
  const next = md.replace(re, (_m, start: string, _old: string, end: string) => `${start}\n${block}\n${end}`);
  const errors: string[] = [];

  if (next !== md) {
    if (check) errors.push('docs/scope.md: the covered components are stale — run `pnpm docs:scope`.');
    else fs.writeFileSync(SCOPE, next);
  }

  // 2. Gaps: the table rows in the "Huecos" section, `Name` | decision | …
  const gaps = archetypeGaps();
  const rows = new Map<string, string>();
  for (const line of section(next, /Huecos/).split('\n')) {
    const cells = line.split('|').map(s => s.trim());
    const name = cells[1]?.match(/^`(\w+)`$/)?.[1];
    if (name) rows.set(name, cells[2] ?? '');
  }
  for (const [gap, families] of gaps) {
    if (!rows.has(gap)) errors.push(`docs/scope.md › Huecos: \`${gap}\` (a gap in ${families.join(', ')}) is not classified. Ask the owner: Aplazado or Fuera de alcance, and what to use today.`);
  }
  for (const [name, decision] of rows) {
    if (!gaps.has(name)) errors.push(`docs/scope.md › Huecos: \`${name}\` is no longer a gap in any archetype playbook — remove its row (or move it to Cubierto if it was built).`);
    if (!/^(Aplazado|Fuera de alcance)$/.test(decision)) errors.push(`docs/scope.md › Huecos: \`${name}\` has decision "${decision}", expected "Aplazado" or "Fuera de alcance".`);
  }

  // 3. Packages.
  const covered = section(next, /^## Cubierto/);
  const deferred = section(next, /^## Aplazado/);
  for (const dir of fs.readdirSync(path.join(root, 'packages'))) {
    const file = path.join(root, 'packages', dir, 'package.json');
    if (!fs.existsSync(file)) continue;
    const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
    const where = pkg.private ? deferred : covered;
    if (!where.includes(`\`${pkg.name}\``)) errors.push(`docs/scope.md: \`${pkg.name}\` (${pkg.private ? 'private' : 'published'}) is not named under "${pkg.private ? 'Aplazado' : 'Cubierto'}".`);
  }

  if (errors.length) {
    console.error(`docs:scope — ${errors.length} problem(s):\n${errors.map(e => `  ✗ ${e}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`docs:scope ✓ ${manifest.components.length} components covered, ${gaps.size} gaps classified.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
