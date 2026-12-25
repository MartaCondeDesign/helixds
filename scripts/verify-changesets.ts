/**
 * verify:changesets — a breaking change ships with its migration note (AI-Ready Roadmap › Communication).
 *
 * 1. Every pending changeset (.changeset/*.md) that says **Breaking:** also says **Migration:**, with the
 *    before → after an app (or the agent updating it) needs.
 * 2. With --staged (pre-commit) or --base <ref> (CI, a pull request): a prop removed or renamed in a
 *    published package's `*.types.ts` needs a pending changeset whose **Breaking:** paragraph names it in
 *    backticks (`actions`) and that has a **Migration:**. That is what #96 (FAB actions → options) and #97
 *    (AvatarGroup max → maxVisible) lacked: both reached @helixds/react with no line saying how to move.
 *
 * The notes reach users through each package's CHANGELOG.md (written by `changeset version`, shipped in the
 * npm package) and the root CHANGELOG.md's "Migration notes" (scripts/generate-changelog.ts --md).
 * Convention: .changeset/README.md › Breaking changes. `pnpm test:changesets` tests it.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.env.HELIX_CHANGESETS_ROOT ?? path.resolve(import.meta.dirname, '..');
const csDir = path.join(root, '.changeset');
const arg = (flag: string) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : undefined);
const staged = process.argv.includes('--staged');
const base = arg('--base');

export type Changeset = { file: string; packages: string[]; body: string; breaking?: string; migration?: string };

/** The paragraph that starts with **Label:**, without the label; undefined when there is none. */
const paragraph = (body: string, label: string) => {
  const m = body.match(new RegExp(`\\*\\*${label}:\\*\\*\\s*([\\s\\S]*?)(?:\\n\\s*\\n|$)`));
  return m ? m[1].trim() : undefined;
};

export function readChangesets(dir = csDir): Changeset[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.md') && f !== 'README.md')
    .map(f => {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      const fm = src.match(/^---\n([\s\S]*?)\n---\n?/);
      const packages = fm ? [...fm[1].matchAll(/"([^"]+)"\s*:/g)].map(m => m[1]) : [];
      const body = fm ? src.slice(fm[0].length).trim() : src.trim();
      return { file: f, packages, body, breaking: paragraph(body, 'Breaking'), migration: paragraph(body, 'Migration') };
    });
}

/** Prop names a diff takes out of a `*.types.ts` without putting them back in the same file. */
export function removedProps(diff: string): { file: string; prop: string }[] {
  const out: { file: string; prop: string }[] = [];
  const PROP = /^[-+]\s+(?:readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:/;
  for (const chunk of diff.split(/^diff --git /m).slice(1)) {
    const file = chunk.match(/^a\/(\S+)/)?.[1];
    if (!file || !/^packages\/[^/]+\/src\/.*\.types\.ts$/.test(file)) continue;
    const minus = new Set<string>();
    const plus = new Set<string>();
    for (const line of chunk.split('\n')) {
      if (line.startsWith('---') || line.startsWith('+++')) continue;
      const m = line.match(PROP);
      if (m) (line[0] === '-' ? minus : plus).add(m[1]);
    }
    for (const prop of minus) if (!plus.has(prop)) out.push({ file, prop });
  }
  return out;
}

const publicPackageDirs = () => fs.readdirSync(path.join(root, 'packages'))
  .filter(d => {
    const p = path.join(root, 'packages', d, 'package.json');
    return fs.existsSync(p) && !JSON.parse(fs.readFileSync(p, 'utf8')).private;
  });

function main() {
  const problems: string[] = [];
  const changesets = readChangesets();

  for (const c of changesets) {
    if (c.breaking !== undefined && !c.migration) {
      problems.push(`.changeset/${c.file}: says **Breaking:** but has no **Migration:** paragraph (what to change, before → after).`);
    }
  }

  if (staged || base) {
    const args = staged ? ['diff', '--cached', '-U0'] : ['diff', '-U0', `${base}...HEAD`];
    const diff = execFileSync('git', [...args, '--', 'packages'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const published = new Set(publicPackageDirs());
    for (const { file, prop } of removedProps(diff)) {
      if (!published.has(file.split('/')[1])) continue;
      const covered = changesets.some(c => c.migration && c.breaking?.includes(`\`${prop}\``));
      if (!covered) {
        problems.push(
          `${file}: \`${prop}\` is removed or renamed, and no changeset says how to move. Add one (pnpm changeset) with ` +
          `"**Breaking:** … \`${prop}\` …" and "**Migration:** before → after" (.changeset/README.md › Breaking changes).`,
        );
      }
    }
  }

  if (problems.length) {
    console.error('✗ verify:changesets\n' + problems.map(p => `  • ${p}`).join('\n'));
    process.exit(1);
  }
  const breaking = changesets.filter(c => c.breaking !== undefined).length;
  console.log(`✅ verify:changesets — ${changesets.length} pending changeset(s), ${breaking} breaking, each with its migration note`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
