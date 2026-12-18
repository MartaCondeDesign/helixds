/**
 * pnpm verify:spacing-split — ADR-002 › Token architecture "Off-scale distances": an off-scale distance (6px, 10px…) is never one box's padding or gap.
 * It is split into scale tokens across nested boxes (Badge: 4px on the root + 2px on badge-content; Chip's
 * dismiss: 4px on the button + 2px on chip-dismiss-icon), so Figma binds each part to one spacing variable.
 *
 * Fails when a padding or gap in packages/core/src/globals.css is a calc() that only adds spacing tokens
 * (`calc(var(--helix-spacing-2xs) + var(--helix-spacing-3xs))`): that is the same off-scale distance, hidden in
 * one box. Figma can't bind a sum, so the builder leaves it a raw 6. Runs in pre-commit.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CSS = 'packages/core/src/globals.css';

/** Sums found before the check existed, each with why it stays. Fix one → take it off. */
export const KNOWN: Record<string, string> = {
  'combobox-input padding':
    'room for the leading icon, positioned absolute inside the input (12 edge + 16 icon + 8 gap), not a padding the eye reads',
};

const SPACING_VAR = /var\(--helix-(?:primitive-)?spacing-[\w-]+\)/g;

/** A calc() whose terms are only spacing tokens joined by + */
export function isSpacingSum(value: string): boolean {
  for (const m of value.matchAll(/calc\(((?:[^()]|\([^()]*\))*)\)/g)) {
    const body = m[1]!;
    const terms = body.split('+').map(t => t.trim());
    if (terms.length > 1 && terms.every(t => t.replace(SPACING_VAR, '').trim() === '' && (t.match(SPACING_VAR)?.length ?? 0) === 1)) return true;
  }
  return false;
}

export function findSums(css: string): { part: string; property: string; line: number; value: string }[] {
  const out: { part: string; property: string; line: number; value: string }[] = [];
  let part = '?';
  css.split('\n').forEach((line, i) => {
    const sel = line.match(/\[data-helix-part="([\w-]+)"\][^{]*\{/g);
    if (sel) part = sel.at(-1)!.match(/data-helix-part="([\w-]+)"/)![1]!;
    const decl = line.match(/^\s*(padding(?:-[a-z-]+)?|gap|row-gap|column-gap)\s*:\s*([^;]+);/);
    if (decl && isSpacingSum(decl[2]!)) out.push({ part, property: decl[1]!, line: i + 1, value: decl[2]!.trim() });
  });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = findSums(readFileSync(CSS, 'utf8'));
  const key = (f: { part: string; property: string }) => `${f.part} ${f.property.replace(/-.*/, '')}`;
  const bad = found.filter(f => !KNOWN[key(f)]);
  const fixed = Object.keys(KNOWN).filter(k => !found.some(f => key(f) === k));
  for (const f of bad) console.error(`❌ ${CSS}:${f.line} ${f.part} ${f.property}: ${f.value}\n   an off-scale distance summed in one box: split it across nested boxes, one spacing token each (ADR-002 › Token architecture "Off-scale distances"; Badge and Chip's dismiss do it)`);
  for (const k of fixed) console.error(`❌ verify:spacing-split: "${k}" no longer sums spacing tokens: take it off KNOWN in scripts/verify-spacing-split.ts`);
  if (bad.length || fixed.length) process.exit(1);
  console.log(`✅ verify:spacing-split: no padding or gap sums spacing tokens in one box (${Object.keys(KNOWN).length} known, with its reason)`);
}
