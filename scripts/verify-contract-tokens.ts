/**
 * pnpm verify:contract-tokens [--fix] [--only Name,Name]
 *
 * Every component's contract (contracts/components/{Name}.json → `tokens`) is the one list Storybook's
 * Tokens panel shows. This keeps that list true to the component's real CSS (packages/core/src/globals.css):
 *
 *   ✗ a row names a --helix-* var helix.css doesn't define (a renamed or deleted token)
 *   ✗ the CSS applies a var(--helix-*) no row lists
 *   ✗ the CSS applies a raw value (hex, rgb(), px…) no `value` row records: it has no token, so the
 *     contract must at least say so (the panel shows it marked "no token")
 *   ✗ a `value` row records a raw value the CSS no longer applies on that part (stale, e.g. copied from an
 *     old .doc.ts); a row set by the component's code instead of its CSS says `"source": "js"`
 *
 * --fix appends a row for every gap it can describe from the CSS alone (part, property, token or value,
 * variant/size/state from the selector). It never removes a row and never picks a token: an unknown
 * token stays an error for a person to resolve. --prune-stale removes the stale `value` rows. Needs packages/tokens/dist/helix.css
 * (`pnpm --filter @helixds/tokens build`). Runs in pre-commit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadInputs, checkComponent, type CssDecl } from './contract-tokens-lib';

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const fix = args.includes('--fix');
const pruneStale = args.includes('--prune-stale');
const onlyArg = args.find(a => a.startsWith('--only'));
const only = onlyArg ? new Set((onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1] ?? '').split(',').filter(Boolean)) : null;

if (!fs.existsSync(path.join(root, 'packages/tokens/dist/helix.css'))) {
  console.error('verify:contract-tokens needs packages/tokens/dist/helix.css: run `pnpm --filter @helixds/tokens build` first.');
  process.exit(1);
}

const { decls, defined, contracts } = loadInputs();

// ── Describing a CSS declaration as a contract row ──────────────────────────
function kindFor(property: string, token = ''): string {
  if (/transition|animation/.test(property) || /duration|easing|delay/.test(token)) return 'animation';
  if (/^(color|background|background-color|border-color|border-(top|right|bottom|left)-color|outline-color|fill|stroke)$/.test(property)) return 'color';
  if (/^border(-(top|right|bottom|left))?$/.test(property) || property === 'outline') return /color|fill|text|icon/.test(token) ? 'color' : 'space';
  if (/^font-|^line-height$|^letter-spacing$/.test(property)) return 'typography';
  if (property === 'border-radius' || /radius/.test(token)) return 'radius';
  if (property === 'box-shadow') return 'shadow';
  return 'space';
}

// Color rows use the panel's vocabulary (fill / text / icon / border); everything else keeps the CSS property.
function labelFor(d: CssDecl, token = ''): string {
  if (/^background(-color)?$/.test(d.property)) return 'fill';
  if (d.property === 'color') return /icon|chevron/.test(`${d.part} ${token}`) ? 'icon' : 'text';
  if (/^border(-(top|right|bottom|left))?-color$/.test(d.property)) return 'border';
  return d.property;
}

function axisFor(property: string): 'horizontal' | 'vertical' | undefined {
  if (/(top|bottom|block)$|^height$|^row-gap$/.test(property)) return 'vertical';
  if (/(left|right|inline|start|end)$|^width$|^column-gap$/.test(property)) return 'horizontal';
  return undefined;
}

// The selector branch that styles this part, with :not(…) removed so `:hover:not(:disabled)` reads as hover.
function branchFor(d: CssDecl): string {
  const branch = d.selector.split(',').find(b => [...b.matchAll(/data-helix-part="([^"]+)"/g)].pop()?.[1] === d.part) ?? d.selector;
  let out = branch;
  for (let prev = ''; prev !== out;) { prev = out; out = out.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ''); }
  return out;
}

function describe(d: CssDecl, extra: { token?: string; value?: string }) {
  const branch = branchFor(d);
  const variant = branch.match(/\[data-variant="([^"]+)"\]/)?.[1];
  const size = branch.match(/\[data-size="([^"]+)"\]/)?.[1];
  const state = /:hover/.test(branch) ? 'hover'
    : /:active/.test(branch) ? 'press'
      : /:disabled|\[data-disabled\]|\[aria-disabled/.test(branch) ? 'disabled'
        : /:focus/.test(branch) ? 'focus' : undefined;
  // Any other condition the rule depends on (checked, invalid, open…) goes in meta, so the row says when it applies.
  const conditions = [...branch.matchAll(/\[data-(?!helix-part|variant|size|disabled)([\w-]+)(?:="([^"]*)")?\]|:(checked|placeholder-shown|first-child|last-child)\b/g)]
    .map(m => (m[3] ?? (m[2] ? `${m[1]} ${m[2]}` : m[1])).replace(/-/g, ' '));
  const kind = kindFor(d.property, extra.token);
  const row: Record<string, unknown> = { part: d.part, label: labelFor(d, extra.token), ...extra, kind };
  if (variant) row.variant = variant;
  if (size) row.size = size;
  if (state) row.state = state;
  const axis = kind === 'space' ? axisFor(d.property) : undefined;
  if (axis) row.axis = axis;
  if (conditions.length) row.meta = `When ${[...new Set(conditions)].join(', ')}`;
  return row;
}

// Rewrites only the "tokens" array of a contract, one row per line, leaving the rest of the file as written.
function writeRows(file: string, rows: unknown[]) {
  const text = fs.readFileSync(file, 'utf8');
  const start = text.indexOf('"tokens": [');
  if (start === -1) throw new Error(`${file}: no "tokens" array to append to`);
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = text.indexOf('[', start); i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  const body = rows.map(r => `    {${Object.entries(r as Record<string, unknown>).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')}}`).join(',\n');
  const next = text.slice(0, start) + `"tokens": [\n${body}\n  ]` + text.slice(end + 1);
  JSON.parse(next);
  fs.writeFileSync(file, next);
}

// ── Run ─────────────────────────────────────────────────────────────────────
let errors = 0;
let added = 0;
const lines: string[] = [];
for (const contract of contracts) {
  if (only && !only.has(contract.name)) continue;
  const report = checkComponent(contract, decls, defined);
  if (pruneStale && report.staleValues.length) {
    const stale = new Set(report.staleValues.map(v => `${v.part}|${v.label}|${v.value}`));
    contract.tokens = (contract.tokens ?? []).filter(r => r.token || !stale.has(`${r.part}|${r.label}|${r.value}`));
    writeRows(path.join(root, 'contracts/components', `${contract.name}.json`), contract.tokens);
    lines.push(`🧹 ${contract.name}: ${report.staleValues.length} stale value row(s) removed: ${report.staleValues.map(v => `${v.part} ${v.label} ${v.value}`).join(', ')}`);
    report.staleValues = [];
  }
  if (fix && (report.missingTokens.length || report.missingValues.length)) {
    const extra = [
      ...report.missingTokens.map(m => describe(decls.find(d => d.selector === m.selector && d.property === m.property && d.part === m.part)!, { token: m.token })),
      ...report.missingValues.map(m => describe(decls.find(d => d.selector === m.selector && d.property === m.property && d.part === m.part)!, { value: m.value })),
    ];
    writeRows(path.join(root, 'contracts/components', `${contract.name}.json`), [...(contract.tokens ?? []), ...extra]);
    added += extra.length;
    lines.push(`✏️  ${contract.name}: ${extra.length} row(s) added from its CSS`);
    report.missingTokens = [];
    report.missingValues = [];
  }
  const problems = [
    ...report.unknownTokens.map(u => `  ✗ ${u.part}: ${u.token} is not defined in helix.css (renamed or deleted? fix or remove the row)`),
    ...report.missingTokens.map(m => `  ✗ ${m.part} ${m.property}: ${m.token} is applied by the CSS but not in the contract`),
    ...report.missingValues.map(m => `  ✗ ${m.part} ${m.property}: raw value "${m.value}" has no token and no \`value\` row`),
    ...report.staleValues.map(v => `  ✗ ${v.part} ${v.label}: the contract records raw value "${v.value}" but the CSS doesn't apply it (stale? fix or remove the row; --prune-stale removes it)`),
  ];
  if (problems.length) {
    errors += problems.length;
    lines.push(`${contract.name} (${contract.tokens?.length ?? 0} rows)`, ...problems);
  }
}
if (lines.length) console.log(lines.join('\n'));
if (errors) {
  console.error(`\n❌ verify:contract-tokens — ${errors} problem(s). \`pnpm verify:contract-tokens --fix\` adds the rows it can describe from the CSS; an unknown token needs a person.`);
  process.exit(1);
}
console.log(`✅ verify:contract-tokens — ${only ? only.size : contracts.length} contracts match their CSS${added ? ` (${added} rows added)` : ''}`);
