/**
 * `pnpm helix brief <Name> [--json]` — everything an agent reads before building or changing a component, in ONE read:
 * the contract (props, states, anatomy, sizing, token policy, a11y, figma), its component.* tokens resolved to what they
 * alias and their light/dark value, the patterns that name it, its family's playbook rules about it, the code → Figma
 * table from figma-map.md, where it stands (status, Figma sync, audit) and the files to open. Before it, a build read about
 * 10 files (AI Speed, 2026-12-16): the contract, prop-map, figma-map, the conversion standard, the pattern, the archetype…
 *
 * Read-only. It quotes the sources instead of summarising them (each section says where it comes from), so it never
 * drifts from them: re-run it, don't save its output. Counts as reading the contract for the contract hook
 * (scripts/claude-contract-hook.mjs), like `pnpm helix component <Name>`.
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..');
const rel = (p: string) => path.relative(root, p);
const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const exists = (p: string) => fs.existsSync(path.join(root, p));

type Leaf = { $value: unknown; $type?: string; $description?: string };
function flatten(node: Record<string, unknown>, at: string[] = []): { path: string; token: Leaf }[] {
  return Object.entries(node).flatMap(([k, v]) => {
    if ((k.startsWith('$') && k !== '$root') || !v || typeof v !== 'object') return [];
    const where = k === '$root' ? at : [...at, k]; // a $root token is its group's own base value
    return '$value' in (v as object) ? [{ path: where.join('.'), token: v as Leaf }] : flatten(v as Record<string, unknown>, where);
  });
}

/** Light / dark value of every --helix-* variable (built CSS), aliases followed. */
function cssValues() {
  const file = path.join(root, 'packages/tokens/dist/helix.css');
  if (!fs.existsSync(file)) return { light: new Map<string, string>(), dark: new Map<string, string>() };
  const css = fs.readFileSync(file, 'utf8');
  const ds = css.indexOf(':root[data-theme="dark"]');
  const decls = (chunk: string) => new Map([...chunk.matchAll(/(--helix-[\w-]+):\s*([^;]+);/g)].map(m => [m[1]!, m[2]!.replace(/\s*\/\*.*$/, '').trim()]));
  const light = decls(css.slice(0, ds)), dark = decls(css.slice(ds, css.indexOf('}', ds)));
  const resolve = (n: string, layer: Map<string, string>, d = 0): string | undefined => { const v = layer.get(n) ?? light.get(n); const r = v?.match(/^var\((--helix-[\w-]+)\)$/)?.[1]; return r && d < 20 ? resolve(r, layer, d + 1) : v; };
  return { light: new Map([...light.keys()].map(k => [k, resolve(k, new Map())!])), dark: new Map([...dark.keys()].map(k => [k, resolve(k, dark)!])) };
}

const frontmatter = (text: string) => {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  const out: Record<string, string> = {};
  for (const line of m?.[1]?.split('\n') ?? []) { const kv = line.match(/^(\w+):\s*(.*)$/); if (kv) out[kv[1]!] = kv[2]!.replace(/^"|"$/g, ''); }
  return out;
};
const listOf = (v: string | undefined) => (v ?? '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean);

export function brief(input: string) {
  const manifest = readJson('contracts/manifest.json');
  const entry = manifest.components.find((c: { name: string }) => c.name.toLowerCase() === input.toLowerCase());
  if (!entry) return { error: `No component named '${input}'. pnpm helix components lists them.` };
  const name: string = entry.name;
  const contract = readJson(entry.contract);
  const prefix = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

  // component.* tokens: the key is the camelCase name (iconButton), or a shorter one it starts with (radio → RadioButton)
  const tokens = readJson('packages/tokens/src/tokens.json');
  const camel = name[0]!.toLowerCase() + name.slice(1);
  const key = Object.keys(tokens.component ?? {}).filter(k => k === camel || camel.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  const { light, dark } = cssValues();
  const compTokens = key ? flatten(tokens.component[key], ['component', key]).map(({ path: p, token }) => {
    const cssVar = '--helix-' + p.split('.').slice(1).join('-');
    const value = typeof token.$value === 'string' ? token.$value : JSON.stringify(token.$value);
    return { token: p, aliases: typeof token.$value === 'string' && /^\{.*\}$/.test(value) ? value.slice(1, -1) : null, value: light.get(cssVar) ?? value, ...(dark.has(cssVar) && dark.get(cssVar) !== light.get(cssVar) ? { dark: dark.get(cssVar) } : {}), cssVar };
  }) : [];

  // patterns that name it (frontmatter components:), and the Figma conversion pattern it belongs to
  const patDir = path.join(root, '.ai/maps/patterns');
  const patterns = fs.readdirSync(patDir).filter(f => f.endsWith('.md')).map(f => ({ f, fm: frontmatter(fs.readFileSync(path.join(patDir, f), 'utf8')) }))
    .filter(({ fm }) => listOf(fm.components).includes(name)).map(({ f, fm }) => ({ name: f.replace(/\.md$/, ''), when: fm.when ?? '', file: rel(path.join(patDir, f)) }));
  const conversion = readJson('contracts/figma-conversion.json');
  const figmaPattern = (conversion.patterns ?? []).find((p: { components: string[] }) => p.components.includes(name)) ?? null;

  // the family playbook: its question, and every line that names this component
  const archFile = entry.archetype ? `.ai/maps/archetypes/${entry.archetype}.md` : null;
  const arch = archFile && exists(archFile) ? fs.readFileSync(path.join(root, archFile), 'utf8') : null;
  const archetype = entry.archetype ? {
    family: entry.archetype, file: arch ? archFile : null,
    question: arch ? frontmatter(arch).question ?? null : null,
    siblings: manifest.components.filter((c: { archetype?: string; name: string }) => c.archetype === entry.archetype && c.name !== name).map((c: { name: string }) => c.name),
    rules: arch ? arch.split('\n').filter(l => new RegExp('`' + name + '`|\\b' + name + '\\.').test(l) && !l.startsWith('|')).map(l => l.trim()) : [],
  } : null;

  // code → Figma: the component's section of figma-map.md, as generated
  const fmap = exists('.ai/maps/figma-map.md') ? fs.readFileSync(path.join(root, '.ai/maps/figma-map.md'), 'utf8') : '';
  const at = fmap.indexOf(`\n### ${name} (`);
  const figmaTable = at < 0 ? null : fmap.slice(at + 1, fmap.indexOf('\n### ', at + 5) < 0 ? undefined : fmap.indexOf('\n### ', at + 5)).trim();
  const sync = (readJson('contracts/figma-sync.json').components ?? []).find((c: { name: string }) => c.name === name) ?? null;
  const stab = (readJson('contracts/stability.json').components ?? []).find((c: { name: string }) => c.name === name) ?? null;
  const failing = stab ? Object.entries(stab.checks ?? {}).filter(([, c]) => !(c as { pass: boolean }).pass).map(([k, c]) => `${k}: ${((c as { details?: string[] }).details ?? []).join('; ')}`) : [];

  const impl = entry.implementation as string | null;
  const files = [entry.contract, impl && `${impl}/${name}.types.ts`, impl && `${impl}/${name}.tsx`, impl && `${impl}/${name}.doc.ts`, entry.story,
    exists(`.ai/figma-expected/${name}.json`) && `.ai/figma-expected/${name}.json`, exists(`.ai/figma-blueprint/${name}.json`) && `.ai/figma-blueprint/${name}.json`].filter(Boolean) as string[];
  // its CSS: the globals.css lines that select its parts
  const globals = path.join(root, 'packages/core/src/globals.css');
  const cssLines = fs.existsSync(globals) ? fs.readFileSync(globals, 'utf8').split('\n').map((l, i) => [i + 1, l] as const).filter(([, l]) => l.includes(`[data-helix-part="${prefix}`)).map(([i]) => i) : [];

  return {
    name, status: entry.status, version: entry.version, purpose: contract.purpose, import: contract.import ?? null,
    neverUseFor: contract.neverUseFor ?? [], rationale: contract.rationale ?? null, governance: contract.governance ?? null,
    props: contract.props ?? [], states: contract.states ?? {}, anatomy: contract.anatomy ?? [], sizing: contract.sizing ?? {},
    tokenPolicy: contract.tokenPolicy ?? {}, a11y: { role: contract.a11y?.role, keyboardNav: contract.a11y?.keyboardNav ?? [], wcag: contract.a11y?.wcag ?? [] },
    figma: contract.figma ?? null,
    tokens: compTokens, patterns, figmaPattern, archetype, figmaTable,
    standing: { status: stab?.status ?? entry.status, failing, figma: stab?.figma?.state ?? null, synced: sync ? { inFigma: sync.inFigma, set: sync.compSetId ?? sync.figmaNodeId ?? null, syncedCommit: sync.syncedCommit ?? null, audit: sync.audit ? { pass: sync.audit.pass, date: sync.audit.date } : null } : null },
    dependencies: { uses: entry.dependsOn ?? null, usedBy: entry.dependents ?? null, impact: entry.impact ?? [] },
    files, css: cssLines.length ? `packages/core/src/globals.css lines ${cssLines[0]}–${cssLines.at(-1)} (${cssLines.length} selectors)` : null,
    next: [
      `pnpm figma:blueprint ${name}  (Storybook running) → pnpm figma:build ${name} --out /tmp/${name}.js → one use_figma call`,
      `pnpm verify:stable --only ${name}`, `pnpm a11y all ${name}`,
    ],
  };
}

type Brief = Exclude<ReturnType<typeof brief>, { error: string }>;
export function formatBrief(b: Brief): string {
  const out: string[] = [];
  const h = (t: string, src?: string) => out.push('', `## ${t}${src ? `  (${src})` : ''}`);
  out.push(`# ${b.name} — ${b.status}, v${b.version}${b.archetype ? `, ${b.archetype.family}` : ''}`, '', b.purpose, ...(b.import ? ['', '`' + b.import + '`'] : []));
  if (b.neverUseFor.length) { h('Never use for', 'contract'); b.neverUseFor.forEach((x: string) => out.push(`- ${x}`)); }
  if (b.rationale) { h('Rationale', 'contract'); out.push(b.rationale); }
  h('Props', 'contract — the only valid names; anti-synonyms in .ai/maps/prop-map.md');
  for (const p of b.props as { name: string; type: string; required?: boolean; default?: unknown; description?: string }[]) out.push(`- \`${p.name}${p.required ? '' : '?'}: ${p.type}\`${p.default !== undefined ? ` = ${JSON.stringify(p.default)}` : ''} — ${p.description ?? ''}`);
  h('States and anatomy', 'contract');
  out.push(`states: ${JSON.stringify(b.states)}`);
  for (const a of b.anatomy as { part: string; element?: string; description?: string; optional?: boolean }[]) out.push(`- \`${a.part}\` <${a.element ?? '?'}>${a.optional ? ' (optional)' : ''} — ${a.description ?? ''}`);
  h('Sizing and token policy', 'contract');
  out.push('sizing: ' + JSON.stringify(b.sizing), 'tokenPolicy: ' + JSON.stringify(b.tokenPolicy), `a11y: role ${b.a11y.role ?? '—'} · keys: ${b.a11y.keyboardNav.join('; ') || '—'} · ${b.a11y.wcag.join(', ')}`);
  if (b.tokens.length) {
    h('Its tokens', 'packages/tokens/src/tokens.json → component.*, values from dist/helix.css');
    for (const t of b.tokens) out.push(`- \`${t.cssVar}\`${t.aliases ? ` → ${t.aliases}` : ''} = ${t.value}${'dark' in t ? ` / dark ${t.dark}` : ''}`);
  }
  if (b.patterns.length || b.figmaPattern) {
    h('Patterns', '.ai/maps/patterns/ — read the ones that apply before building');
    for (const p of b.patterns) out.push(`- **${p.name}** (${p.file}) — ${p.when}`);
    if (b.figmaPattern) out.push(`- Figma conversion pattern **${b.figmaPattern.id}** (contracts/figma-conversion.json): props ${JSON.stringify(b.figmaPattern.props)} · states ${JSON.stringify(b.figmaPattern.states ?? [])}${b.figmaPattern.anatomy ? ` · anatomy ${b.figmaPattern.anatomy}` : ''}`);
  }
  if (b.archetype) {
    h(`Family: ${b.archetype.family}`, b.archetype.file ?? 'no playbook yet');
    if (b.archetype.question) out.push(`Question: ${b.archetype.question}`);
    out.push(`Siblings: ${b.archetype.siblings.join(', ') || '—'}`);
    b.archetype.rules.forEach((r: string) => out.push(r.startsWith('-') || /^\d/.test(r) ? r : `- ${r}`));
  }
  if (b.figmaTable) { h('Code → Figma', '.ai/maps/figma-map.md, generated'); out.push(b.figmaTable.replace(/^### .*\n/, '')); }
  if (b.figma) { h('Figma in the contract', 'figma.*'); out.push('```json', JSON.stringify(b.figma, null, 2), '```'); }
  h('Where it stands', 'contracts/stability.json · figma-sync.json · manifest.json');
  out.push(`status ${b.standing.status}${b.standing.failing.length ? ` — failing: ${b.standing.failing.join(' | ')}` : ''} · Figma ${b.standing.figma ?? '—'}${b.standing.synced ? ` · set ${b.standing.synced.set ?? '—'} · synced ${b.standing.synced.syncedCommit?.slice(0, 7) ?? '—'} · audit ${b.standing.synced.audit ? (b.standing.synced.audit.pass ? 'pass' : 'FAIL') + ' ' + b.standing.synced.audit.date : '—'}` : ''}`);
  const edges = (e: { instances?: { component: string }[]; slots?: { component: string }[] } | null) => e ? [...(e.instances ?? []), ...(e.slots ?? [])].map(x => x.component).join(', ') || '—' : '—';
  out.push(`uses: ${edges(b.dependencies.uses)} · used by: ${edges(b.dependencies.usedBy)} · a change reaches: ${b.dependencies.impact.join(', ') || '—'}`);
  h('Files'); b.files.forEach(f => out.push(`- ${f}`)); if (b.css) out.push(`- ${b.css}`);
  h('Next'); b.next.forEach(n => out.push(`- \`${n}\``));
  return out.join('\n').trim() + '\n';
}
