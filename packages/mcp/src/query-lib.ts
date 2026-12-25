/**
 * Read-only query layer for Helix's agent context.
 *
 * Keep data access here, independent of the interface: the terminal CLI (scripts/helix-cli.ts, through
 * scripts/helix-query-lib.ts) and the MCP server both call these same functions — no duplicated search or
 * ranking. Which files they read — the repo's sources or an install's packages — is ./sources.ts's call.
 */
import fs from 'fs';
import path from 'path';
import { isAlias, toCss } from '../../tokens/src/dtcg.mjs';
import { sources } from './sources.ts';

const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;

type ManifestEntry = {
  name: string;
  category: string;
  archetype?: string;
  status: string;
  version: string;
  purpose: string;
  contract: string;
  // Who uses whom (scripts/component-dependencies.ts). Optional: a manifest from an older @helixds/react has none.
  dependsOn?: { instances: Edge[]; slots: SlotEdge[]; examples: Edge[] };
  dependents?: { instances: Edge[]; slots: SlotEdge[]; examples: Edge[]; compositions: Array<{ title: string; count: number }> };
  subcomponents?: string[];
  impact?: string[];
};
type Edge = { component: string; count: number };
type SlotEdge = { component: string; props: string[] };
type Manifest = { components: ManifestEntry[] };
type Contract = {
  name: string;
  purpose: string;
  import?: string;
  neverUseFor?: string[];
  rationale?: string;
  governance?: { mayExtendLocally?: string[]; mustEscalateToDS?: string[] };
  states?: Record<string, unknown>;
  props?: Array<{ name: string; type: string; required?: boolean; default?: unknown; description: string }>;
  tokenPolicy?: { allowed?: string[]; forbidden?: string[] };
  a11y?: { role?: string; keyboardNav?: string[]; wcag?: string[] };
};
type TokenLeaf = { $value: unknown; $type?: string; $description?: string; $extensions?: Record<string, unknown> };

/** A token's value as CSS — the alias itself, or its DTCG 2025.10 value rendered ("#2563eb", "16px"). */
const cssOf = (token: TokenLeaf) => (isAlias(token.$value) ? token.$value : toCss(token.$value, token.$type, { extensions: token.$extensions }));

function manifest(): Manifest {
  return readJson<Manifest>(sources().manifest);
}

function normalized(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function score(query: string, text: string): number {
  const q = normalized(query);
  const target = normalized(text);
  if (!q) return 0;
  if (target === q) return 100;
  if (target.startsWith(q)) return 80;
  if (target.includes(q)) return 60;
  return q.split(' ').filter(word => target.includes(word)).length * 10;
}

export function listComponents(status?: string) {
  return manifest().components
    .filter(component => !status || component.status === status)
    .map(({ name, category, archetype, status, version, purpose, contract }) => ({
      name, category, archetype: archetype ?? null, status, version, purpose, import: readJson<Contract>(sources().contract(contract)).import ?? null,
    }));
}

/**
 * The dependency graph of one component, shaped for an agent about to use or change it: what it renders,
 * what renders it, and — the point — every component a change to it reaches (`impact`), so a change to Icon
 * isn't made as if Button, Modal and 19 others didn't render it. `null` when the manifest has no graph.
 */
function dependenciesOf(entry: ManifestEntry) {
  if (!entry.dependsOn || !entry.dependents) return null;
  const uniq = (list: string[]) => [...new Set(list)].sort((a, b) => a.localeCompare(b));
  const impact = entry.impact ?? [];
  return {
    uses: uniq([...entry.dependsOn.instances, ...entry.dependsOn.slots].map(e => e.component)),
    usedBy: uniq([...entry.dependents.instances, ...entry.dependents.slots].map(e => e.component)),
    subcomponents: entry.subcomponents ?? [],
    usedInPages: entry.dependents.compositions.map(c => c.title),
    impact,
    note: impact.length
      ? `Changing ${entry.name} can change how these ${impact.length} components render — check them too; a stable one drops to beta until it is re-verified (ADR-005 › Status).`
      : `No other Helix component renders ${entry.name}: a change to it stays inside it.`,
  };
}

export function getComponent(name: string) {
  const found = manifest().components.find(component => component.name.toLowerCase() === name.toLowerCase());
  if (!found) return undefined;
  const { dependsOn: _d, dependents: _r, subcomponents: _s, impact: _i, ...entry } = found;
  const contract = readJson<Contract>(sources().contract(entry.contract));
  return {
    ...entry,
    // First, so an agent sees where to import from before anything else (agents guessed @helix/react).
    import: contract.import ?? null,
    props: contract.props ?? [],
    neverUseFor: contract.neverUseFor ?? [],
    rationale: contract.rationale ?? null,
    governance: contract.governance ?? null,
    states: contract.states ?? {},
    tokenPolicy: contract.tokenPolicy ?? {},
    accessibility: contract.a11y ?? {},
    dependencies: dependenciesOf(found),
    suggestedNext: [...(entry.archetype && archetypeFile(entry.archetype) ? [`pnpm helix archetype ${entry.archetype} --json`] : []), `pnpm helix pattern search-filter --json`, `pnpm helix token color.fill.primary-interactive-default --json`],
  };
}

function flattenTokens(value: Record<string, unknown>, prefix = ''): Array<{ path: string; token: TokenLeaf }> {
  return Object.entries(value).flatMap(([key, child]) => {
    // A group's $root token (DTCG 2025.10) is the group's own base value: it answers to the group's path.
    const tokenPath = key === '$root' ? prefix : prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object' && '$value' in child) {
      return [{ path: tokenPath, token: child as TokenLeaf }];
    }
    return child && typeof child === 'object'
      ? flattenTokens(child as Record<string, unknown>, tokenPath)
      : [];
  });
}

export function getToken(tokenPath: string) {
  const all = flattenTokens(readJson<Record<string, unknown>>(sources().tokensJson));
  const find = (p: string) => all.find(entry => entry.path === p || entry.path === `semantic.${p}`);
  // Names used to join levels with a dash (color.border.neutral-light); a dot joins them now.
  const token = find(tokenPath) ?? find(tokenPath.replace(/-/g, '.'));
  if (!token) return undefined;
  return {
    path: token.path.replace(/^semantic\./, ''),
    value: token.token.$value,
    css: cssOf(token.token),
    type: token.token.$type,
    description: token.token.$description,
    cssVariable: `--helix-${token.path.replace(/^semantic\./, '').replace(/\./g, '-')}`,
  };
}

export function getPattern(name: string) {
  const file = `${name.replace(/\.md$/, '')}.md`;
  const patternPath = path.join(sources().patterns, file);
  if (path.basename(file) !== file || !fs.existsSync(patternPath)) return undefined;
  return { name: file.replace(/\.md$/, ''), source: sources().patternSource(file), guidance: fs.readFileSync(patternPath, 'utf8') };
}

function archetypeFile(archetype: string): string | undefined {
  const dir = sources().archetypes;
  const file = path.join(dir, `${archetype}.md`);
  return /^[a-z-]+$/.test(archetype) && fs.existsSync(file) ? file : undefined;
}

/**
 * An archetype playbook — one family of components (overlays, feedback-status…) side by side: a decision
 * tree, a comparison table, "don't use X, use Y" rules, each tagged with its evidence, and the components
 * the contracts cite that Helix doesn't have yet (gaps). Takes the archetype ("overlays") or any member
 * component ("Tooltip") — "which overlay do I use?" starts from whatever the agent was about to reach for.
 */
export function getArchetype(nameOrComponent: string) {
  const query = nameOrComponent.trim();
  const component = manifest().components.find(c => c.name.toLowerCase() === query.toLowerCase());
  const archetype = component ? component.archetype : query.toLowerCase();
  if (!archetype) return undefined;
  const members = manifest().components.filter(c => c.archetype === archetype).map(({ name, status, purpose }) => ({ name, status, purpose }));
  const file = archetypeFile(archetype);
  if (!file && !members.length) return undefined;
  return {
    archetype,
    ...(component ? { matchedComponent: component.name } : {}),
    members,
    source: file ? sources().archetypeSource(`${archetype}.md`) : null,
    playbook: file ? fs.readFileSync(file, 'utf8') : null,
    note: file
      ? 'Rules tagged [proposed] are not approved by the design-system owner yet — treat them as advice, and prefer the contract-tagged ones when they disagree. Names in `gaps` are not Helix components: never import them.'
      : `No playbook for "${archetype}" yet — compare its members' contracts (neverUseFor) with helix_get_contracts.`,
  };
}

export function listArchetypes() {
  const byArchetype = new Map<string, string[]>();
  for (const c of manifest().components) if (c.archetype) byArchetype.set(c.archetype, [...(byArchetype.get(c.archetype) ?? []), c.name]);
  return [...byArchetype].map(([archetype, components]) => ({ archetype, components, playbook: !!archetypeFile(archetype) }));
}

export function search(query: string) {
  const componentMatches = manifest().components
    .map(component => {
      const contract = readJson<Contract>(sources().contract(component.contract));
      return { ...component, score: score(query, `${component.name} ${JSON.stringify(contract)}`) };
    })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 8)
    .map(({ name, category, status, purpose }) => ({ kind: 'component', name, category, status, purpose }));

  const patternDir = sources().patterns;
  const patternMatches = fs.readdirSync(patternDir).filter(file => file.endsWith('.md')).map(file => {
    const guidance = fs.readFileSync(path.join(patternDir, file), 'utf8');
    return { name: file.replace(/\.md$/, ''), guidance, score: score(query, `${file} ${guidance}`) };
  }).filter(result => result.score > 0).sort((a, b) => b.score - a.score).slice(0, 5)
    .map(({ name }) => ({ kind: 'pattern', name, source: sources().patternSource(`${name}.md`) }));

  const tokenMatches = flattenTokens(readJson<Record<string, unknown>>(sources().tokensJson))
    .map(entry => ({ ...entry, score: score(query, entry.path) }))
    .filter(result => result.score > 0 && result.path.startsWith('semantic.'))
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, 8)
    .map(({ path: tokenPath, token }) => ({ kind: 'token', path: tokenPath.replace(/^semantic\./, ''), value: cssOf(token), type: token.$type }));

  return { query, results: [...componentMatches, ...patternMatches, ...tokenMatches] };
}

// ── Token search by concept ──────────────────────────────────────────────────
// People and agents describe a token by what it's for ("danger background", "hover border"); token paths use
// Helix's own grammar (fill.danger-interactive-default). Each concept maps the everyday words to the path
// segment that carries that meaning, so the search can bridge the two vocabularies.
const CONCEPTS: Record<string, string[]> = {
  fill: ['background', 'bg', 'fill', 'surface', 'backdrop'],
  text: ['text', 'foreground', 'fg', 'copy', 'font'],
  icon: ['icon', 'glyph'],
  border: ['border', 'outline', 'stroke', 'divider', 'separator'],
  danger: ['danger', 'error', 'destructive', 'delete', 'invalid', 'negative'],
  success: ['success', 'positive', 'ok', 'valid', 'confirm'],
  warning: ['warning', 'caution', 'alert'],
  info: ['info', 'informational', 'note', 'tip'],
  primary: ['primary', 'brand', 'accent'],
  secondary: ['secondary'],
  neutral: ['neutral', 'gray', 'grey', 'muted', 'body'],
  hover: ['hover', 'hovered'],
  press: ['press', 'pressed', 'active'],
  disabled: ['disabled', 'inactive'],
  focus: ['focus', 'focused', 'ring'],
  light: ['light', 'subtle', 'tint', 'soft', 'lighter'],
  dark: ['dark', 'strong', 'darker'],
  page: ['page', 'canvas', 'app'],
  inverse: ['inverse', 'inverted', 'on'],
  link: ['link', 'anchor'],
  chart: ['chart', 'series', 'graph', 'visualization', 'dataviz'],
  spacing: ['spacing', 'space', 'gap', 'padding', 'margin'],
  radius: ['radius', 'corner', 'corners', 'rounded', 'rounding'],
  shadow: ['shadow', 'elevation'],
  duration: ['duration', 'speed', 'timing'],
  easing: ['easing', 'curve'],
};
const CONCEPT_OF = new Map(Object.entries(CONCEPTS).flatMap(([segment, words]) => words.map(word => [word, segment] as const)));

/** Resolved light and dark values of every CSS variable, read from the built helix.css. */
function cssValues() {
  const css = fs.readFileSync(sources().helixCss, 'utf8');
  const darkStart = css.indexOf(':root[data-theme="dark"]');
  const darkEnd = css.indexOf('}', darkStart);
  const decls = (chunk: string) => new Map([...chunk.matchAll(/(--helix-[\w-]+):\s*([^;]+);/g)].map(m => [m[1]!, m[2]!.trim()]));
  const light = decls(css.slice(0, darkStart));
  const darkOnly = decls(css.slice(darkStart, darkEnd));
  // Aliases are emitted as var(--helix-…) chains; follow them so callers still get the final value.
  const resolve = (name: string, layer: Map<string, string>, depth = 0): string | undefined => {
    const value = layer.get(name) ?? light.get(name);
    const ref = value?.match(/^var\((--helix-[\w-]+)\)$/)?.[1];
    return ref && depth < 20 ? resolve(ref, layer, depth + 1) : value;
  };
  const resolved = (names: Iterable<string>, layer: Map<string, string>) =>
    new Map([...names].map(n => [n, resolve(n, layer)!] as const));
  return { light: resolved(light.keys(), new Map()), dark: resolved(darkOnly.keys(), darkOnly) };
}

export function searchTokens(query: string, limit = 8) {
  const words = normalized(query).split(' ').filter(Boolean);
  const { light, dark } = cssValues();
  const semantic = flattenTokens(readJson<Record<string, unknown>>(sources().tokensJson))
    .filter(entry => entry.path.startsWith('semantic.') && entry.token.$type !== 'typography');
  // Words that name no part of any token path ("button", "card") can't narrow the search — report them
  // as ignored instead of letting them block every match.
  const known = new Set(semantic.flatMap(entry => entry.path.replace(/^semantic\./, '').split(/[.-]/)));
  const candidates = [...new Set(words.map(word => CONCEPT_OF.get(word) ?? word))];
  const concepts = candidates.filter(concept => known.has(concept));
  const ignored = words.filter(word => !known.has(CONCEPT_OF.get(word) ?? word));

  const ranked = semantic
    .map(entry => {
      const tokenPath = entry.path.replace(/^semantic\./, '');
      const segments = new Set(tokenPath.split(/[.-]/));
      const matched = concepts.filter(concept => segments.has(concept));
      const description = normalized(entry.token.$description ?? '');
      const descriptionHits = words.filter(word => description.includes(word)).length;
      const cssVariable = `--helix-${tokenPath.replace(/\./g, '-')}`;
      return {
        path: tokenPath,
        cssVariable,
        usage: `var(${cssVariable})`,
        type: entry.token.$type,
        description: entry.token.$description ?? null,
        light: light.get(cssVariable) ?? null,
        dark: dark.get(cssVariable) ?? light.get(cssVariable) ?? null,
        matched,
        // Concepts in the path count most; a description mention breaks ties; shorter paths are the base tone.
        score: matched.length * 10 + descriptionHits - segments.size * 0.1,
      };
    })
    .filter(result => result.matched.length > 0)
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));

  const complete = ranked.filter(result => result.matched.length === concepts.length);
  return {
    query,
    concepts,
    ignored,
    note: !concepts.length ? 'None of these words names a token role, surface or state — try e.g. "danger background", "subtle text", "focus border".'
      : complete.length ? null : `No token matches all of [${concepts.join(', ')}] — these are the closest partial matches.`,
    results: (complete.length ? complete : ranked).slice(0, limit).map(({ score: _score, ...rest }) => rest),
  };
}
