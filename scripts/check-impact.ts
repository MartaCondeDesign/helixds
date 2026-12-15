/**
 * Impact check — you changed a component; which other components does that change reach?
 *
 * Reads what changed (staged, working tree, or since a base ref), attributes it to components by what they
 * render — the same visual comparisons Figma drift uses (scripts/figma-drift.ts), so a status rewrite, a doc
 * or a story doesn't count — and lists each one's `impact` from contracts/manifest.json
 * (scripts/component-dependencies.ts): every component that renders it, transitively. Those can look or behave
 * differently now and need re-verifying (`pnpm verify:stable`, `pnpm a11y all <Name>`).
 *
 * A change counts for a component when it touches:
 *   code      a file of its implementation folder (not {Name}.doc.ts, not a test)
 *   tokens    its own component.<name> subtree in tokens.json (component.radio → RadioButton and RadioGroup)
 *   css       a globals.css rule that targets one of its anatomy parts
 *   contract  props, anatomy, sizing or states (status, version, prose ignored)
 *
 * Warns, never blocks: exit code 0 unless the command itself is wrong.
 *
 * Run: pnpm check:impact [--staged | --base <ref>] [--json]
 *   (none)        working tree + untracked files vs HEAD
 *   --staged      the index vs HEAD — what pre-commit runs
 *   --base <ref>  working tree vs <ref>, e.g. --base origin/main for a whole branch
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { contractVisual, cssRulesFor, tokensFor } from './figma-drift';

const root = path.resolve(import.meta.dirname, '..');
const TOKENS = 'packages/tokens/src/tokens.json';
const CSS = 'packages/core/src/globals.css';

type ManifestEntry = { name: string; status: string; contract: string; implementation: string; impact?: string[] };
export type ChangedComponent = { name: string; reasons: string[] };
export type ImpactEntry = ChangedComponent & { impact: { name: string; status: string }[] };

/** Where to read a file "before" and "after", and which files differ. Injected so tests needn't touch git. */
export type ChangeSource = {
  files: string[];
  before: (file: string) => string | null;
  after: (file: string) => string | null;
};

const git = (cmd: string) => execSync(`git ${cmd}`, { cwd: root, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
const lines = (out: string) => out.split('\n').map(l => l.trim()).filter(Boolean);
const showAt = (rev: string, file: string) => { try { return git(`show ${rev}:${file}`); } catch { return null; } };
const readNow = (file: string) => { const p = path.join(root, file); return fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : null; };

export function gitChangeSource(mode: { staged?: boolean; base?: string }): ChangeSource {
  if (mode.staged) {
    return { files: lines(git('diff --cached --name-only')), before: f => showAt('HEAD', f), after: f => showAt('', f) };
  }
  const base = mode.base ?? 'HEAD';
  const files = [...lines(git(`diff --name-only ${base}`)), ...lines(git('ls-files --others --exclude-standard'))];
  return { files: [...new Set(files)], before: f => showAt(base, f), after: readNow };
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Components a token key belongs to: the exact one (iconButton → IconButton), else every name it prefixes (radio). */
function tokenOwners(key: string, names: string[]): string[] {
  const exact = names.find(n => lowerFirst(n) === key);
  return exact ? [exact] : names.filter(n => n.toLowerCase().startsWith(key.toLowerCase()));
}

export function changedComponents(source: ChangeSource, components: ManifestEntry[]): ChangedComponent[] {
  const reasons = new Map<string, string[]>(components.map(c => [c.name, []]));
  const add = (name: string, reason: string) => { const r = reasons.get(name); if (r && !r.includes(reason)) r.push(reason); };
  const names = components.map(c => c.name);
  const changed = new Set(source.files);

  for (const c of components) {
    // code — the implementation folder, minus what doesn't render (doc metadata, tests).
    const prefix = `${c.implementation}/`;
    const code = source.files.filter(f => f.startsWith(prefix) && !/\.(doc|test|spec)\.tsx?$/.test(f));
    if (code.length) add(c.name, `code (${code.map(f => path.basename(f)).join(', ')})`);

    // contract — only what it says about rendering.
    if (changed.has(c.contract) && contractVisual(source.before(c.contract)) !== contractVisual(source.after(c.contract))) {
      add(c.name, 'contract (props, anatomy, sizing or states)');
    }
  }

  if (changed.has(TOKENS)) {
    const before = source.before(TOKENS), after = source.after(TOKENS);
    const keys = new Set([
      ...Object.keys((before && JSON.parse(before).component) ?? {}),
      ...Object.keys((after && JSON.parse(after).component) ?? {}),
    ]);
    for (const key of keys) {
      // tokensFor() derives the key from a name — give it the key back as one.
      const asName = key.charAt(0).toUpperCase() + key.slice(1);
      if (tokensFor(before, asName) !== tokensFor(after, asName)) for (const owner of tokenOwners(key, names)) add(owner, `tokens (component.${key})`);
    }
  }

  if (changed.has(CSS)) {
    const before = source.before(CSS) ?? '', after = source.after(CSS) ?? '';
    for (const c of components) {
      const contract = source.after(c.contract) ?? source.before(c.contract);
      const parts: string[] = contract ? (JSON.parse(contract).anatomy ?? []).map((a: { part: string }) => a.part) : [];
      const touched = parts.filter(p => {
        const has = (rule: string) => rule.includes(`data-helix-part="${p}"`);
        return JSON.stringify(cssRulesFor(before, parts).filter(has)) !== JSON.stringify(cssRulesFor(after, parts).filter(has));
      });
      if (touched.length) add(c.name, `CSS (${touched.join(', ')})`);
    }
  }

  return [...reasons].filter(([, r]) => r.length).map(([name, r]) => ({ name, reasons: r }));
}

export function impactOf(changed: ChangedComponent[], components: ManifestEntry[]): ImpactEntry[] {
  const byName = new Map(components.map(c => [c.name, c]));
  return changed.map(c => ({
    ...c,
    impact: (byName.get(c.name)?.impact ?? []).map(name => ({ name, status: byName.get(name)?.status ?? 'unknown' })),
  }));
}

/** The warning, as printed by pre-commit and verify:stable. Empty when nothing reaches another component. */
export function formatImpact(entries: ImpactEntry[]): string {
  const reaching = entries.filter(e => e.impact.length);
  if (!reaching.length) return '';
  const out = ['⚠️  Impact — these changes reach other components (contracts/manifest.json → impact):'];
  for (const e of reaching) {
    const stable = e.impact.filter(i => i.status === 'stable').length;
    out.push(`   ${e.name} — ${e.reasons.join('; ')}`);
    out.push(`     → ${e.impact.length} component(s)${stable ? `, ${stable} stable` : ''}: ${e.impact.map(i => i.name).join(', ')}`);
  }
  const all = [...new Set(reaching.flatMap(e => e.impact.map(i => i.name)))]
    .filter(n => !entries.some(e => e.name === n)).sort((a, b) => a.localeCompare(b));
  if (all.length) out.push(`   Re-verify them too: pnpm verify:stable (Storybook running), or one by one: pnpm a11y all <Name> (${all.join(', ')})`);
  return out.join('\n');
}

export function loadManifest(): ManifestEntry[] {
  return JSON.parse(fs.readFileSync(path.join(root, 'contracts/manifest.json'), 'utf-8')).components;
}

// ── CLI ──────────────────────────────────────────────────────────────────────
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const args = process.argv.slice(2);
  const baseIdx = args.indexOf('--base');
  if (baseIdx !== -1 && !args[baseIdx + 1]) {
    console.error('check:impact: --base needs a ref, e.g. --base origin/main');
    process.exit(2);
  }
  const components = loadManifest();
  const source = gitChangeSource({ staged: args.includes('--staged'), base: baseIdx !== -1 ? args[baseIdx + 1] : undefined });
  const entries = impactOf(changedComponents(source, components), components);
  if (args.includes('--json')) {
    console.log(JSON.stringify(entries, null, 2));
  } else {
    const text = formatImpact(entries);
    const local = entries.filter(e => !e.impact.length).map(e => e.name);
    if (text) console.log(text);
    if (local.length) console.log(`ℹ️  Changed, reaching no other component: ${local.join(', ')}`);
    if (!entries.length) console.log('✅ check:impact — no component changed what it renders');
  }
}
