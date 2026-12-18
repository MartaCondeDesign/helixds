/**
 * pnpm docs:missing-tokens [--check]
 *
 * Every value a component applies WITHOUT a token, gathered from every contract
 * (contracts/components/{Name}.json → tokens, the rows with `value` and no `token`, kept true to the CSS
 * by `pnpm verify:contract-tokens`) and grouped by category, not by component: each raw value shows
 * once, with every component that uses it and how many they are. It's what Storybook's
 * Foundation › Missing Tokens page shows, so the owner can see where a new token would serve several
 * components at once (owner's request 2026-12-17).
 *
 * Writes .ai/maps/missing-tokens.json (generated, never hand-edited). Runs in pre-commit; CI runs
 * `--check`, which fails when the file is stale. Values that aren't design (display, cursor, keywords
 * such as transparent or currentColor) are left out. What ADR-002 › Token policy allows without a token
 * (min/max sizes, distances above 128px) is listed apart, under `allowed`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { rawLiterals } from './contract-tokens-lib';

const root = path.resolve(import.meta.dirname, '..');
const OUT = path.join(root, '.ai/maps/missing-tokens.json');

interface Row { part: string; label: string; token?: string; value?: string; state?: string; variant?: string; size?: string; meta?: string }
interface Use { component: string; storyId: string | null; part: string; property: string; value: string; state?: string; variant?: string; size?: string }
interface Entry { category: string; value: string; properties: string[]; count: number; components: string[]; uses: Use[]; allowedBy?: string }

// The order the page shows categories in: color first (by role), then the rest as on the Tokens panel.
export const CATEGORY_ORDER = [
  'Color · text', 'Color · background', 'Color · border', 'Color · icon',
  'Border width', 'Spacing', 'Sizing', 'Radius', 'Typography', 'Shadow', 'Opacity', 'Motion', 'Other',
];

const isColorLiteral = (v: string) => /^#|^(rgb|hsl)a?\(/i.test(v);

export function categoryFor(property: string, literal: string): string {
  const p = property.toLowerCase();
  if (isColorLiteral(literal)) {
    if (/^(background|fill)/.test(p) || p === 'fill') return 'Color · background';
    if (/border|outline/.test(p)) return 'Color · border';
    if (/icon|stroke/.test(p)) return 'Color · icon';
    return 'Color · text';
  }
  if (/radius/.test(p)) return 'Radius';
  if (/shadow/.test(p)) return 'Shadow';
  if (/^(border|outline|stroke)/.test(p)) return 'Border width';
  if (/^font|line-height|letter-spacing/.test(p)) return 'Typography';
  if (/padding|margin|gap|inset|^top$|^left$|^right$|^bottom$/.test(p)) return 'Spacing';
  if (/width|height|size/.test(p)) return 'Sizing';
  if (/opacity/.test(p)) return 'Opacity';
  if (/transition|animation|duration|delay/.test(p)) return 'Motion';
  return 'Other';
}

// ADR-002 › Token policy: min/max sizes are a per-component characteristic, and distances above 128px have no token.
export function allowedBy(property: string, literal: string, category: string): string | undefined {
  if (/^(min|max)-/.test(property)) return 'min/max size (ADR-002 › Token policy)';
  const px = literal.match(/^(\d+(?:\.\d+)?)px$/);
  if (px && Number(px[1]) > 128 && (category === 'Spacing' || category === 'Sizing')) return 'above 128px (ADR-002 › Token policy)';
  return undefined;
}

// The raw pieces of a value worth grouping on. A shadow groups on the whole value with its tokens blanked
// (every 3px focus halo is the same idea, whatever color token it mixes); anything else on each literal.
export function literalsOf(property: string, value: string): string[] {
  if (/shadow/.test(property)) return rawLiterals(value).length ? [value.replace(/var\([^()]*\)/g, 'var(…)')] : [];
  const found = rawLiterals(value);
  // Unitless numbers that are a design decision: an opacity, a weight, a line height.
  if (!found.length && /^(opacity|font-weight|line-height)$/.test(property) && /^-?\d*\.?\d+$/.test(value.trim())) return [value.trim()];
  return found;
}

function storyIdFor(name: string, storyFile: string | undefined): string | null {
  if (!storyFile) return null;
  const file = path.join(root, storyFile);
  if (!fs.existsSync(file)) return null;
  const title = fs.readFileSync(file, 'utf8').match(/title:\s*['"]([^'"]+)['"]/)?.[1];
  return title ? `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}--docs` : null;
}

export function build() {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'contracts/manifest.json'), 'utf8'));
  const stories = new Map<string, string>((manifest.components ?? []).map((c: { name: string; story?: string }) => [c.name, c.story]));
  const dir = path.join(root, 'contracts/components');
  const entries = new Map<string, Entry>();
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    const contract = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { name: string; tokens?: Row[] };
    for (const row of contract.tokens ?? []) {
      if (row.token || row.value === undefined) continue;
      const property = row.label;
      for (const literal of new Set(literalsOf(property, row.value))) {
        const category = categoryFor(property, literal);
        const allowed = allowedBy(property, literal, category);
        const key = `${allowed ? 'allowed' : 'missing'}|${category}|${literal}`;
        const entry = entries.get(key) ?? { category, value: literal, properties: [], count: 0, components: [], uses: [], ...(allowed ? { allowedBy: allowed } : {}) };
        entries.set(key, entry);
        if (!entry.properties.includes(property)) entry.properties.push(property);
        if (!entry.components.includes(contract.name)) entry.components.push(contract.name);
        entry.uses.push({
          component: contract.name, storyId: storyIdFor(contract.name, stories.get(contract.name)), part: row.part, property, value: row.value,
          ...(row.state ? { state: row.state } : {}), ...(row.variant ? { variant: row.variant } : {}), ...(row.size ? { size: row.size } : {}),
        });
      }
    }
  }
  const sorted = [...entries.values()].map(e => ({ ...e, count: e.components.length, properties: e.properties.sort() }))
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || b.count - a.count || a.value.localeCompare(b.value, 'en', { numeric: true }));
  const missing = sorted.filter(e => !e.allowedBy);
  const allowed = sorted.filter(e => e.allowedBy);
  const categories = CATEGORY_ORDER.map(category => ({ category, entries: missing.filter(e => e.category === category) })).filter(c => c.entries.length);
  return {
    $comment: 'Generated by `pnpm docs:missing-tokens` from contracts/components/*.json (rows with a value and no token). Do not hand-edit.',
    summary: {
      values: missing.length,
      components: new Set(missing.flatMap(e => e.components)).size,
      sharedByTwoOrMore: missing.filter(e => e.count >= 2).length,
      allowed: allowed.length,
    },
    categories,
    allowed,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  const next = JSON.stringify(build(), null, 2) + '\n';
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (process.argv.includes('--check')) {
    if (current !== next) {
      console.error('❌ .ai/maps/missing-tokens.json is stale: run `pnpm docs:missing-tokens` and commit it.');
      process.exit(1);
    }
    console.log('✅ .ai/maps/missing-tokens.json is up to date');
  } else {
    fs.writeFileSync(OUT, next);
    const data = JSON.parse(next);
    console.log(`✅ .ai/maps/missing-tokens.json: ${data.summary.values} values with no token in ${data.summary.components} components (${data.summary.sharedByTwoOrMore} shared by 2 or more), ${data.summary.allowed} allowed by rule 3`);
  }
}
