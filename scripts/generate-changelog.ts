/**
 * Generates .ai/maps/changelog.json from `git log` — one entry per commit, grouped by day.
 * Storybook's Changelog story (apps/storybook/stories/Changelog.stories.tsx) imports this file
 * directly to render an always-current "what changed" page inside Storybook itself.
 *
 * The output is GENERATED and not tracked by git (.gitignore) — it is derived from `git log`, so storing
 * it would only add a "Regenerate changelog" commit after every real one (that's what the old post-commit
 * hook did: 108 of the first 273 commits). It is rebuilt instead on `pnpm install`, when Storybook starts
 * or builds, and after every commit (.husky/post-commit), so the page is always current. Run by hand:
 * pnpm docs:changelog. The tracked CHANGELOG.md (--md, see the bottom of this file) is different: the
 * same hook amends it into each commit, so it never needs its own commit either; a PR merged on GitHub gets
 * its entry from .github/workflows/changelog.yml (--pr), committed to the PR branch before the squash merge.
 *
 * Each commit also gets a `bump` classification (major/minor/patch — always one of the three, no
 * fallback "other" bucket) — a KEYWORD HEURISTIC on the commit subject, not a real semver signal.
 * This repo's commits don't use conventional-commit prefixes (feat:/fix:/...), so there's no
 * reliable signal to parse; this is a deliberately fuzzy stand-in the user chose over enforcing a
 * new commit convention. Treat `bump` as "a rough read of what kind of change this was," not an
 * authoritative version-bump decision — packages here are `private: true` and nothing is actually
 * published, so no real version number depends on it.
 *
 * Also resolves `origin`'s GitHub URL (`repoUrl`) so each commit's hash can link straight to it on
 * GitHub — null if there's no `origin` remote or it isn't a github.com one, in which case the page
 * just renders the hash as plain text instead of a broken link.
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { squashedChanges } from './changelog-lib';

const root    = path.resolve(import.meta.dirname, '..');
const outPath = path.join(root, '.ai/maps/changelog.json');

// Keyword heuristic, checked in this order (first match wins):
//   major — removal/rename/breaking-sounding language
//   patch — fix-sounding language
//   minor — addition-sounding language
//   (fallback) — anything matching none of the above (docs, refactors, reorganizing, ...) is
//   also patch — the user wants every commit landing in one of the three real buckets, no "other".
type Bump = 'major' | 'minor' | 'patch';
const MAJOR_RE = /\b(remove|removed|removing|delete|deleted|drop|dropped|break|breaking|rename|renamed)\b/i;
const PATCH_RE = /\b(fix|fixed|fixes|bug|correct|corrected|resolve|resolved)\b/i;
const MINOR_RE = /\b(add|added|adding|create|created|introduce|introduced|new)\b/i;
// Newer commits do use conventional prefixes; when one is present it wins over the keywords
// (`feat!:` used to land in patch because "publish under the @helixds scope" has no keyword).
const CONVENTIONAL_RE = /^([a-z]+)(\([^)]*\))?(!)?:/;
// Without a prefix, the subject's FIRST word says what the commit mainly did. A keyword later in
// the sentence is usually a side note: "Fix Figma-link spacing; drop the dash" is a fix, not a
// removal. Only when the first word is no known verb ("Chip s is 24px (xs removed)") do the
// keyword scans below decide.
const LEADING_VERB: Record<string, Bump> = Object.fromEntries([
  ...['remove', 'delete', 'drop', 'rename', 'break'].map(v => [v, 'major'] as const),
  ...['add', 'create', 'introduce', 'implement', 'support', 'wire', 'show', 'translate'].map(v => [v, 'minor'] as const),
  ...['fix', 'correct', 'resolve', 'restore', 'update', 'fill', 'document', 'tighten', 'simplify', 'unify',
    'split', 'fold', 'restructure', 'rework', 'rewrite', 'refactor', 'move', 'polish', 'refine', 'tweak',
    'clean', 'align', 'adjust', 'improve', 'verify', 'regenerate'].map(v => [v, 'patch'] as const),
]);

function classify(subject: string): Bump {
  const conv = subject.match(CONVENTIONAL_RE);
  if (conv?.[3] || /BREAKING CHANGE/.test(subject)) return 'major';
  if (conv?.[1] === 'feat') return 'minor';
  if (conv?.[1] === 'fix') return 'patch';
  if (conv) return 'patch'; // chore:/docs:/eval:/… — housekeeping, whatever words follow
  const leading = LEADING_VERB[subject.match(/^[A-Za-z]+/)?.[0].toLowerCase() ?? ''];
  if (leading) return leading;
  if (MAJOR_RE.test(subject)) return 'major';
  if (PATCH_RE.test(subject)) return 'patch';
  if (MINOR_RE.test(subject)) return 'minor';
  return 'patch';
}

// Normalizes `git remote get-url origin` (HTTPS or SSH form) into a plain
// `https://github.com/{owner}/{repo}` base the Changelog page can append `/commit/{hash}` to.
// Returns null if there's no `origin` remote, or it isn't a github.com remote — the page just
// renders hashes as plain text in that case, no broken links.
function getGithubRepoUrl(): string | null {
  let remote: string;
  try {
    remote = execSync('git remote get-url origin', { cwd: root, encoding: 'utf-8' }).trim();
  } catch {
    return null;
  }
  const sshMatch = remote.match(/^git@github\.com:(.+?)(\.git)?$/);
  if (sshMatch) return `https://github.com/${sshMatch[1]}`;
  const httpsMatch = remote.match(/^https:\/\/github\.com\/(.+?)(\.git)?$/);
  if (httpsMatch) return `https://github.com/${httpsMatch[1]}`;
  return null;
}

// %x1f asks git itself to insert the ASCII unit-separator byte (0x1F) — resolved by git, not the
// shell, so there's no shell-escaping risk from embedding a raw control character in the command.
const FIELD_SEP = '%x1f';
// %b (the body) can span lines, so each commit ends with the record separator %x1e instead of a newline.
const format = ['%H', '%ad', '%s', '%an', '%b'].join(FIELD_SEP) + '%x1e';

// --pr <number> --pr-title "<title>" [--base origin/main]: CHANGELOG.md as it will read once this pull
// request is squash-merged — the base branch's history plus one entry for the PR (its title, the commits
// it carries, a link to it). .github/workflows/changelog.yml runs it on every PR and commits the file to the
// PR's own branch, so the squash merge carries its entry into main with no commit of its own.
const argValue = (flag: string) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : undefined);
const prNumber = argValue('--pr');
const prTitle = argValue('--pr-title');
const base = argValue('--base') ?? 'origin/main';
if (prNumber && (!/^\d+$/.test(prNumber) || !prTitle)) {
  console.error('--pr needs a PR number and --pr-title "<title>"');
  process.exit(1);
}

const raw = execSync(
  'git log --pretty=format:' + format + ' --date=format:%Y-%m-%d' + (prNumber ? ` ${base}` : ''),
  { cwd: root, encoding: 'utf-8', maxBuffer: 1024 * 1024 * 64 },
).trim();

type Commit = { hash: string; subject: string; author: string; bump: Bump; changes?: string[] };
type Day = { date: string; commits: Commit[] };

const days: Day[] = [];
const byDate = new Map<string, Commit[]>();

if (raw.length > 0) {
  for (const record of raw.split('\x1e')) {
    const [hash, date, subject, author, body = ''] = record.replace(/^\n/, '').split('\x1f');
    if (!hash || !date || !subject) continue;
    // Bookkeeping commits from the old auto-commit hook — not changes anyone made.
    if (subject.startsWith('Regenerate changelog')) continue;
    if (!byDate.has(date)) {
      byDate.set(date, []);
      days.push({ date, commits: byDate.get(date)! });
    }
    byDate.get(date)!.push({
      hash: hash.slice(0, 7),
      subject,
      author: author ?? 'unknown',
      bump: classify(subject),
      ...(squashedChanges(body).length ? { changes: squashedChanges(body) } : {}),
    });
  }
}

if (prNumber && prTitle) {
  // The PR's own commits, minus merges of the base and this workflow's bookkeeping commits.
  const carried = execSync(`git log --no-merges --format=%s ${base}..HEAD`, { cwd: root, encoding: 'utf-8' })
    .split('\n').map(s => s.trim())
    .filter(s => s && !s.startsWith('Update CHANGELOG.md for #') && !s.startsWith('Regenerate changelog'))
    .reverse();
  const today = new Date().toISOString().slice(0, 10);
  const entry: Commit = {
    hash: `#${prNumber}`, subject: `${prTitle} (#${prNumber})`, author: 'pull request', bump: classify(prTitle),
    ...(carried.length ? { changes: carried } : {}),
  };
  if (days[0]?.date === today) days[0].commits.unshift(entry);
  else days.unshift({ date: today, commits: [entry] });
}

const allCommits = days.flatMap(d => d.commits);
const bumpCounts = {
  major: allCommits.filter(c => c.bump === 'major').length,
  minor: allCommits.filter(c => c.bump === 'minor').length,
  patch: allCommits.filter(c => c.bump === 'patch').length,
};

const changelog = {
  $comment: 'Generated by scripts/generate-changelog.ts — do not hand-edit. Run `pnpm docs:changelog` to regenerate.',
  generatedAt: new Date().toISOString(),
  commitCount: allCommits.length,
  bumpCounts,
  repoUrl: getGithubRepoUrl(),
  days,
};

const nextJson = JSON.stringify(changelog, null, 2) + '\n';
const prevJson = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf-8') : null;

const strip = (s: string) => s.replace(/"generatedAt": "[^"]*",\n/, '');
const changed = prevJson === null || strip(prevJson) !== strip(nextJson);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
// In --pr mode only CHANGELOG.md is the point; the local JSON keeps describing the real git log.
if (!prNumber) fs.writeFileSync(outPath, nextJson);

if (!prNumber) console.log(
  changed
    ? '✅ .ai/maps/changelog.json regenerated — ' + changelog.commitCount + ' commits across ' + days.length + ' day(s)'
    : '✅ .ai/maps/changelog.json already matches — ' + changelog.commitCount + ' commits across ' + days.length + ' day(s)',
);

// --md: also write CHANGELOG.md at the repo root — the agent-readable twin of the JSON above.
// Unlike the JSON it IS tracked. .husky/post-commit runs this with --head-pending and amends the
// regenerated file into the commit that was just made, so every commit carries its own entry and
// the tree is never left dirty. Agents and audit tools look for a root CHANGELOG.md with
// "## <version>" headings; breaking changes come first because that is what someone (or
// something) migrating code needs.
if (process.argv.includes('--md')) {
  const mdPath = path.join(root, 'CHANGELOG.md');
  const version = JSON.parse(fs.readFileSync(path.join(root, 'packages/core/package.json'), 'utf-8')).version;
  // --head-pending: HEAD is about to be amended (new hash), so its current hash would be a dead link.
  // It gets its real hash on the next regeneration, once it is no longer HEAD.
  const pendingHash = process.argv.includes('--head-pending') ? days[0]?.commits[0]?.hash : undefined;
  const link = (c: Commit) =>
    c.hash === pendingHash ? 'latest commit'
    : c.hash.startsWith('#') ? (changelog.repoUrl ? `[${c.hash}](${changelog.repoUrl}/pull/${c.hash.slice(1)})` : c.hash)
    : changelog.repoUrl ? `[\`${c.hash}\`](${changelog.repoUrl}/commit/${c.hash})` : `\`${c.hash}\``;
  const line = (d: Day, c: Commit) => [`- ${d.date} — ${c.subject} (${link(c)})`, ...(c.changes ?? []).map(change => `  - ${change}`)].join('\n');
  // Releases, newest first: each @helixds/react@<version> tag (release-publish.mjs creates one per publish),
  // or, in a clone without tags, the "Version Packages" commit that set the version. A commit belongs to the
  // release whose commit is the first one at or below it in the log; everything above the newest is unreleased.
  const releases = findReleases(prNumber ? base : 'HEAD');
  const bucketOf = new Map<string, string>();
  {
    let bucket = 'unreleased';
    const at = new Map(releases.map(r => [r.hash, r.version]));
    for (const c of days.flatMap(d => d.commits)) {
      bucket = at.get(c.hash) ?? bucket;
      bucketOf.set(c.hash, bucket);
    }
  }
  const section = (title: string, bump: Bump, bucket: string) => {
    const lines = days.flatMap(d => d.commits.filter(c => c.bump === bump && bucketOf.get(c.hash) === bucket).map(c => line(d, c)));
    return lines.length ? [`### ${title}`, '', ...lines, ''] : [];
  };
  const migrations = (notes: MigrationNote[]) => notes.length
    ? ['### Migration notes', '', ...notes.flatMap(n => [`- **Breaking:** ${n.breaking}`, `  **Migration:** ${n.migration}`]), '']
    : [];
  const body = (bucket: string, notes: MigrationNote[]) => [
    ...migrations(notes),
    ...section('⚠️ Breaking changes', 'major', bucket),
    ...section('Added', 'minor', bucket),
    ...section('Changed & fixed', 'patch', bucket),
  ];
  const released = releasedMigrations();
  const unreleasedBody = body('unreleased', pendingMigrations());
  const md = [
    '# Changelog',
    '',
    '<!-- Generated by scripts/generate-changelog.ts --md from git log — do not hand-edit. Updated automatically on every commit (.husky/post-commit) and on every pull request (.github/workflows/changelog.yml). -->',
    '',
    'All notable changes to Helix DS, one section per version published on npm (all `@helixds/*` packages share',
    'one version). Entries come from commit subjects; the breaking/added/changed split is a heuristic',
    '(conventional prefix first, then keywords), not a semver guarantee. **Migration notes** are written by hand',
    'in each breaking change\'s changeset (.changeset/README.md › Breaking changes) and say what to change.',
    '',
    `## [Unreleased] - not on npm yet (published: ${version})`,
    '',
    ...(unreleasedBody.length ? unreleasedBody : ['Nothing since the last release.', '']),
    ...releases.flatMap(r => [
      `## [${r.version}] - ${r.date}`,
      '',
      `On npm: [\`@helixds/react@${r.version}\`](https://www.npmjs.com/package/@helixds/react/v/${r.version}) and the other \`@helixds/*\` packages.`,
      '',
      ...body(r.version, released.get(r.version) ?? []),
    ]),
  ].join('\n');
  fs.writeFileSync(mdPath, md);
  console.log('✅ CHANGELOG.md written — ' + bumpCounts.major + ' breaking, ' + bumpCounts.minor + ' added, ' + bumpCounts.patch + ' changed/fixed');
}

type Release = { version: string; hash: string; date: string };

/** Published versions, newest first: from the release tags, else from the "Version Packages" commits. */
function findReleases(ref: string): Release[] {
  const git = (cmd: string) => execSync(cmd, { cwd: root, encoding: 'utf-8' }).trim();
  const byVersion = new Map<string, Release>();
  const listTags = () => git("git tag --list '@helixds/react@*' --merged " + ref).split('\n').filter(Boolean);
  let tags = listTags();
  // A clone made without tags would put every commit before the first "Version Packages" in the wrong
  // release; fetch them once (quietly, and carry on offline: the commits then fall back below).
  if (tags.length === 0) {
    try { execSync('git fetch --quiet --tags origin', { cwd: root, stdio: 'ignore', timeout: 15000 }); tags = listTags(); } catch { /* offline */ }
  }
  for (const tag of tags) {
    const version = tag.slice('@helixds/react@'.length);
    const [hash, date] = git(`git log -1 --format=%H%x1f%ad --date=format:%Y-%m-%d ${JSON.stringify(tag)}`).split('\x1f');
    byVersion.set(version, { version, hash: hash.slice(0, 7), date });
  }
  const bumps = git(`git log --format=%H%x1f%ad%x1f%s --date=format:%Y-%m-%d ${ref} -- packages/core/package.json`);
  for (const rec of bumps.split('\n').filter(Boolean)) {
    const [hash, date, subject] = rec.split('\x1f');
    if (!subject.startsWith('Version Packages')) continue;
    const version = JSON.parse(git(`git show ${hash}:packages/core/package.json`)).version as string;
    if (!byVersion.has(version)) byVersion.set(version, { version, hash: hash.slice(0, 7), date });
  }
  const order = (v: string) => v.split('.').map(n => n.padStart(6, '0')).join('.');
  return [...byVersion.values()].sort((a, b) => order(b.version).localeCompare(order(a.version)));
}

type MigrationNote = { breaking: string; migration: string };
/** Each "**Breaking:** … **Migration:** …" pair in a text, once per breaking line across calls (`seen`). */
function notesIn(text: string, seen: Set<string>): MigrationNote[] {
  const pair = /\*\*Breaking:\*\*\s*([\s\S]*?)\n\s*\n\s*\*\*Migration:\*\*\s*([\s\S]*?)(?=\n\s*\n|\n- |$)/g;
  const oneLine = (t: string) => t.replace(/\s*\n\s*/g, ' ').trim();
  return [...text.matchAll(pair)]
    .map(m => ({ breaking: oneLine(m[1]), migration: oneLine(m[2]) }))
    .filter(n => !seen.has(n.breaking) && (seen.add(n.breaking), true));
}

/** Migration notes of the changesets not released yet (.changeset/*.md). */
function pendingMigrations(): MigrationNote[] {
  const dir = path.join(root, '.changeset');
  if (!fs.existsSync(dir)) return [];
  const seen = new Set<string>();
  return fs.readdirSync(dir).filter(f => f.endsWith('.md') && f !== 'README.md').sort()
    .flatMap(f => notesIn(fs.readFileSync(path.join(dir, f), 'utf-8').replace(/^---\n[\s\S]*?\n---\n?/, ''), seen));
}

/** Migration notes per released version, read from each package's CHANGELOG.md (written by `changeset version`). */
function releasedMigrations(): Map<string, MigrationNote[]> {
  const out = new Map<string, MigrationNote[]>();
  const seen = new Set<string>();
  for (const dir of fs.readdirSync(path.join(root, 'packages')).sort()) {
    const file = path.join(root, 'packages', dir, 'CHANGELOG.md');
    if (!fs.existsSync(file)) continue;
    for (const part of fs.readFileSync(file, 'utf-8').split(/^## /m).slice(1)) {
      const version = part.slice(0, part.indexOf('\n')).trim();
      const notes = notesIn(part, seen);
      if (notes.length) out.set(version, [...(out.get(version) ?? []), ...notes]);
    }
  }
  return out;
}
