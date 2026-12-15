/**
 * Checks the archetype playbooks (.ai/maps/archetypes/*.md) against the contracts — no AI, just a yes/no.
 *
 * A playbook puts one family of components side by side (overlays, feedback-status…) with a decision tree,
 * a comparison table and "don't use X, use Y" rules. Written by hand, it drifts like any doc; this keeps it
 * honest:
 *
 *   1. every contract has an `archetype` from the schema's enum
 *   2. a playbook's `components` are exactly the contracts with that archetype — no more, no less
 *   3. every component it names in backticks exists, or is declared in `gaps`
 *   4. a `gaps` entry is not a real component (once it's built, it stops being a gap) and is explained in the body
 *   5. every rule (a decision-tree step, a "don't use" line, a table row) ends with an evidence tag, and every tag
 *      points at something real: [Name.neverUseFor|purpose|rationale] → that contract field is filled in;
 *      [pattern: name] → .ai/maps/patterns/name.md exists; [proposed] → a rule no contract states yet
 *   6. every member component appears in the decision tree
 *
 * [proposed] rules don't fail the check — they're listed, because each one waits on the design-system owner.
 *
 * Run: pnpm verify:archetypes            (exit 1 on any error)
 *      pnpm verify:archetypes --proposed (also print every [proposed] rule)
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const contractsDir = path.join(root, 'contracts/components');
const playbooksDir = path.join(root, '.ai/maps/archetypes');
const patternsDir = path.join(root, '.ai/maps/patterns');
const schema = JSON.parse(fs.readFileSync(path.join(root, 'contracts/component.schema.json'), 'utf8'));
const ARCHETYPES: string[] = schema.properties.archetype?.enum ?? [];

type Contract = { name: string; archetype?: string; purpose?: string; rationale?: string; neverUseFor?: string[] };
const contracts = new Map<string, Contract>(
  fs.readdirSync(contractsDir).filter(f => f.endsWith('.json'))
    .map(f => JSON.parse(fs.readFileSync(path.join(contractsDir, f), 'utf8')) as Contract)
    .map(c => [c.name, c]),
);

const errors: string[] = [];
const proposed: string[] = [];
const summary: string[] = [];

if (!ARCHETYPES.length) errors.push('contracts/component.schema.json has no `archetype` enum.');

// 1. Every contract has a valid archetype.
for (const c of contracts.values()) {
  if (!c.archetype) errors.push(`${c.name}: contract has no \`archetype\`.`);
  else if (!ARCHETYPES.includes(c.archetype)) errors.push(`${c.name}: archetype "${c.archetype}" is not one of ${ARCHETYPES.join(', ')}.`);
}

/** Minimal frontmatter: `key: value` and `key: [a, b]`. */
export function parseFrontmatter(text: string): { data: Record<string, string | string[]>; body: string } {
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { data: {}, body: text };
  const data: Record<string, string | string[]> = {};
  for (const line of match[1]!.split('\n')) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) continue;
    const raw = kv[2]!.trim();
    data[kv[1]!] = raw.startsWith('[')
      ? raw.slice(1, -1).split(',').map(s => s.trim()).filter(Boolean)
      : raw.replace(/^"(.*)"$/, '$1');
  }
  return { data, body: text.slice(match[0].length) };
}

/** The lines of one `## Heading` section. */
function section(body: string, heading: RegExp): string[] {
  const lines = body.split('\n');
  const start = lines.findIndex(l => /^## /.test(l) && heading.test(l));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

const TAG = /\[([^\]]+)\](?!\()/g;
const FIELD_TAG = /^([A-Z]\w*)\.(neverUseFor|purpose|rationale)$/;

function checkTag(file: string, tag: string): void {
  if (tag === 'proposed') return;
  const pattern = tag.match(/^pattern:\s*([\w-]+)$/);
  if (pattern) {
    if (!fs.existsSync(path.join(patternsDir, `${pattern[1]}.md`))) errors.push(`${file}: [pattern: ${pattern[1]}] — no .ai/maps/patterns/${pattern[1]}.md.`);
    return;
  }
  const field = tag.match(FIELD_TAG);
  if (!field) { errors.push(`${file}: unknown evidence tag [${tag}].`); return; }
  const contract = contracts.get(field[1]!);
  if (!contract) { errors.push(`${file}: [${tag}] — no contract named ${field[1]}.`); return; }
  const value = contract[field[2] as 'neverUseFor' | 'purpose' | 'rationale'];
  if (!value || (Array.isArray(value) && !value.length)) errors.push(`${file}: [${tag}] — ${field[1]}'s contract has no ${field[2]}.`);
}

const playbookFiles = fs.existsSync(playbooksDir) ? fs.readdirSync(playbooksDir).filter(f => f.endsWith('.md')) : [];
const covered = new Set<string>();

for (const file of playbookFiles) {
  const rel = `.ai/maps/archetypes/${file}`;
  const { data, body } = parseFrontmatter(fs.readFileSync(path.join(playbooksDir, file), 'utf8'));
  const archetype = data.archetype as string;
  const members = (data.components ?? []) as string[];
  const gaps = (data.gaps ?? []) as string[];
  const boundary = (data.boundary ?? []) as string[];

  if (archetype !== file.replace(/\.md$/, '')) errors.push(`${rel}: archetype "${archetype}" doesn't match the file name.`);
  if (!ARCHETYPES.includes(archetype)) errors.push(`${rel}: archetype "${archetype}" is not in the schema's enum.`);
  covered.add(archetype);

  // 2. Members = contracts with this archetype.
  const expected = [...contracts.values()].filter(c => c.archetype === archetype).map(c => c.name);
  for (const name of expected) if (!members.includes(name)) errors.push(`${rel}: ${name}'s contract says archetype "${archetype}" but it's not in \`components\`.`);
  for (const name of members) if (!expected.includes(name)) errors.push(`${rel}: lists ${name} in \`components\`, but ${name}'s contract archetype is "${contracts.get(name)?.archetype ?? 'missing — no such contract'}".`);
  for (const name of boundary) if (!contracts.has(name)) errors.push(`${rel}: \`boundary\` lists ${name}, which has no contract.`);

  // 3. Every component named in backticks exists or is a declared gap.
  const named = new Set([...body.matchAll(/`([A-Z][A-Za-z]+)`/g)].map(m => m[1]!));
  for (const name of named) {
    if (!contracts.has(name) && !gaps.includes(name)) errors.push(`${rel}: names \`${name}\`, which is neither a Helix component nor in \`gaps\`.`);
  }

  // 4. Gaps are really gaps, and explained.
  for (const gap of gaps) {
    if (contracts.has(gap)) errors.push(`${rel}: \`${gap}\` is in \`gaps\` but it exists now — take it out of gaps and use it in the rules.`);
    if (!named.has(gap)) errors.push(`${rel}: gap \`${gap}\` is never explained in the body.`);
  }

  // 5. Every rule carries an evidence tag; every tag resolves.
  let rules = 0;
  let fromContracts = 0;
  const ruleLines = [
    ...section(body, /Decision tree/i).filter(l => /^\d+\.\s/.test(l)),
    ...section(body, /Don't use/i).filter(l => /^-\s/.test(l)),
    ...section(body, /Side by side/i).filter(l => /^\|/.test(l) && !/^\|[\s|:-]+\|$/.test(l)).slice(1), // drop the header row
  ];
  for (const line of ruleLines) {
    rules++;
    const tags = [...line.matchAll(TAG)].map(m => m[1]!.trim()).filter(t => t === 'proposed' || t.startsWith('pattern:') || FIELD_TAG.test(t) || /^[A-Z]\w*\.\w+$/.test(t));
    if (!tags.length) { errors.push(`${rel}: rule without an evidence tag — "${line.slice(0, 90)}…"`); continue; }
    tags.forEach(t => checkTag(rel, t));
    if (tags.includes('proposed')) proposed.push(`${archetype}: ${line.replace(/\s+/g, ' ').slice(0, 140)}`);
    else fromContracts++;
  }

  // 6. Each member shows up in the decision tree.
  const tree = section(body, /Decision tree/i).join('\n');
  for (const name of members) if (!tree.includes(`\`${name}\``)) errors.push(`${rel}: ${name} is a member but never appears in the decision tree.`);

  summary.push(`  ${archetype.padEnd(20)} ${String(members.length).padStart(2)} components · ${rules} rules (${fromContracts} from contracts/patterns, ${rules - fromContracts} [proposed]) · ${gaps.length} gaps${gaps.length ? `: ${gaps.join(', ')}` : ''}`);
}

const withoutPlaybook = ARCHETYPES.filter(a => !covered.has(a)).map(a => {
  const names = [...contracts.values()].filter(c => c.archetype === a).map(c => c.name);
  return `  ${a.padEnd(20)} ${names.length ? names.join(', ') : '(no components)'}`;
});

console.log(`Archetype playbooks — ${playbookFiles.length} of ${ARCHETYPES.length} archetypes\n${summary.join('\n')}`);
if (withoutPlaybook.length) console.log(`\nNo playbook yet (not an error):\n${withoutPlaybook.join('\n')}`);
if (proposed.length) {
  console.log(`\n${proposed.length} [proposed] rule(s) wait on the design-system owner${process.argv.includes('--proposed') ? ':' : ' — --proposed lists them.'}`);
  if (process.argv.includes('--proposed')) proposed.forEach(p => console.log(`  · ${p}`));
}
if (errors.length) {
  console.error(`\n❌ ${errors.length} problem(s):\n${errors.map(e => `  ${e}`).join('\n')}`);
  process.exit(1);
}
console.log('\n✅ verify:archetypes — every playbook matches the contracts');
