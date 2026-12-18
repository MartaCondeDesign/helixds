/**
 * What a component's CSS really applies, compared with its contract's `tokens` list
 * (contracts/components/{Name}.json → tokens, the source of Storybook's Tokens panel).
 *
 * For every component it reports:
 *   - unknownTokens: a contract row names a --helix-* var that helix.css doesn't define.
 *   - missingTokens: a var(--helix-*) the component's CSS applies that no contract row lists.
 *   - missingValues: a raw value (hex, rgb(), px, rem, a numeric weight…) the CSS applies that no
 *     contract `value` row records. A raw value has no token, so it must at least be written down.
 *
 * "The component's CSS" = every rule in packages/core/src/globals.css whose styled element (the last
 * [data-helix-part="…"] in the selector) is one of the contract's anatomy parts, or of the parts its
 * rows already name. No AI, no browser.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface TokenRow { part: string; label: string; token?: string; value?: string; source?: 'css' | 'js' }
export interface Contract { name: string; anatomy?: { part: string }[]; tokens?: TokenRow[] }
export interface CssDecl { part: string; scope: string; selector: string; property: string; value: string }
export interface ComponentReport {
  name: string;
  rows: number;
  unknownTokens: { part: string; token: string }[];
  missingTokens: { part: string; property: string; token: string; selector: string }[];
  missingValues: { part: string; property: string; value: string; selector: string }[];
  /** A `value` row whose raw literal the CSS doesn't apply on that part any more (copied from an old .doc.ts). */
  staleValues: { part: string; label: string; value: string }[];
}

const root = path.resolve(import.meta.dirname, '..');

/** Tolerant parser: comments stripped, nested @layer/@media blocks walked, one entry per declaration. */
export function parseDeclarations(css: string): { selector: string; property: string; value: string }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: { selector: string; property: string; value: string }[] = [];
  const stack: string[] = [];
  let buf = '';
  for (const ch of text) {
    if (ch === '{') { stack.push(buf.trim()); buf = ''; continue; }
    if (ch === '}') { flush(); stack.pop(); buf = ''; continue; }
    if (ch === ';') { flush(); buf = ''; continue; }
    buf += ch;
  }
  function flush() {
    const selector = stack[stack.length - 1];
    if (!selector || selector.startsWith('@') || selector.startsWith(':root') || /^(from|to|\d+%)/.test(selector)) return;
    const m = buf.trim().match(/^([a-z-]+)\s*:\s*([\s\S]+)$/i);
    if (!m) return;
    out.push({ selector, property: m[1].toLowerCase(), value: m[2].replace(/\s+/g, ' ').replace(/\s*!important$/, '').trim() });
  }
  return out;
}

/** Each comma branch's styled part (its last data-helix-part) and its scope (its first one). */
export function subjectParts(selector: string): { part: string; scope: string }[] {
  return selector.split(',').map(branch => [...branch.matchAll(/data-helix-part="([^"]+)"/g)].map(m => m[1]))
    .filter(parts => parts.length).map(parts => ({ part: parts[parts.length - 1], scope: parts[0] }));
}

// Properties whose value is part of how a component looks; layout mechanics (display, cursor,
// position…) and min/max sizes (a per-component characteristic, ADR-002 › Token policy) aren't asked for.
const VISUAL = /^(color|background(-color)?|border(-(top|right|bottom|left))?(-(color|width))?|border-radius|outline(-color)?|padding(-[a-z]+)?|margin(-[a-z]+)?|gap|row-gap|column-gap|font-size|font-weight|line-height|letter-spacing|box-shadow|height|width|fill|stroke)$/;

/** A literal that isn't a token: a hex/rgb/hsl color, a length other than 0, a numeric weight. */
export function rawLiterals(value: string): string[] {
  const noVars = value.replace(/var\([^()]*(\([^()]*\)[^()]*)*\)/g, ' ');
  const found = [
    ...noVars.matchAll(/#[0-9a-f]{3,8}\b/gi),
    ...noVars.matchAll(/\b(rgba?|hsla?)\([^)]*\)/gi),
    ...noVars.matchAll(/(?<![\w-])-?\d*\.?\d+(px|rem|em)\b/g),
  ].map(m => m[0]).filter(v => !/^-?0+(\.0+)?(px|rem|em)$/.test(v));
  return found;
}

const norm = (v: string) => v.replace(/\s+/g, ' ').trim().toLowerCase();

export function checkComponent(contract: Contract, decls: CssDecl[], defined: Set<string>): ComponentReport {
  const rows = contract.tokens ?? [];
  const parts = new Set([...(contract.anatomy ?? []).map(a => a.part), ...rows.map(r => r.part)]);
  const listedTokens = new Set(rows.map(r => r.token).filter(Boolean));
  const unknownTokens = rows.filter(r => r.token && !defined.has(r.token)).map(r => ({ part: r.part, token: r.token! }));
  // A rule is the component's when it styles one of its parts from inside the component: Button's
  // `[button-icon] > [spinner]` is Button's (it owns both), not Spinner's (the rule starts in Button).
  const mine = decls.filter(d => parts.has(d.part) && parts.has(d.scope));
  const missingTokens: ComponentReport['missingTokens'] = [];
  const missingValues: ComponentReport['missingValues'] = [];
  const seen = new Set<string>();
  for (const d of mine) {
    for (const m of d.value.matchAll(/var\(\s*(--helix-[\w-]+)/g)) {
      const token = m[1];
      if (listedTokens.has(token) || seen.has(`t|${d.part}|${token}`)) continue;
      seen.add(`t|${d.part}|${token}`);
      missingTokens.push({ part: d.part, property: d.property, token, selector: d.selector });
    }
    if (!VISUAL.test(d.property)) continue;
    const literals = rawLiterals(d.value);
    if (!literals.length) continue;
    const covered = rows.some(r => r.value !== undefined && (norm(r.value) === norm(d.value) || literals.every(l => norm(r.value!).includes(norm(l)))));
    const key = `v|${d.part}|${d.property}|${norm(d.value)}`;
    if (covered || seen.has(key)) continue;
    seen.add(key);
    missingValues.push({ part: d.part, property: d.property, value: d.value, selector: d.selector });
  }
  const staleValues = rows.filter(r => r.value !== undefined && !r.token && r.source !== 'js').filter(r => {
    const literals = rawLiterals(r.value!);
    if (!literals.length) return false;
    const onPart = mine.filter(d => d.part === r.part);
    return !onPart.some(d => literals.every(l => rawLiterals(d.value).map(norm).includes(norm(l))));
  }).map(r => ({ part: r.part, label: r.label, value: r.value! }));
  return { name: contract.name, rows: rows.length, unknownTokens, missingTokens, missingValues, staleValues };
}

export function loadInputs() {
  const css = fs.readFileSync(path.join(root, 'packages/core/src/globals.css'), 'utf8');
  const decls: CssDecl[] = parseDeclarations(css).flatMap(d => subjectParts(d.selector).map(({ part, scope }) => ({ ...d, part, scope })));
  const helixCss = fs.readFileSync(path.join(root, 'packages/tokens/dist/helix.css'), 'utf8');
  const defined = new Set([...helixCss.matchAll(/(--helix-[\w-]+)\s*:/g)].map(m => m[1]));
  const dir = path.join(root, 'contracts/components');
  const contracts: Contract[] = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()
    .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  return { decls, defined, contracts };
}
