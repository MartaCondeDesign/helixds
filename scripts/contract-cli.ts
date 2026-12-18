/**
 * Scaffolds a new component contract, and a matching eval prompt stub so new
 * components get vibe-test coverage from day one instead of relying on someone
 * remembering to add it later.
 * Run: pnpm contract <ComponentName> [--archetype <family>] [--like <Sibling>] [--dry-run]
 * (--dry-run prints the contract instead of writing it)
 *
 * --archetype / --like fill the contract from its family's template instead of a blank page, so the agent completes
 * gaps rather than writing from scratch (and the shared parts come out identical to the siblings'):
 *   - the template is the family's own members (contracts with the same `archetype`), read now — never a copy that drifts
 *   - --like <Sibling> (implies its archetype): the props the sibling shares with its Figma conversion pattern
 *     (contracts/figma-conversion.json → patterns: form-field, checkable, group, action, overlay, layout-slot) are copied
 *     with their types, defaults and descriptions; its anatomy parts for them are renamed to the new prefix; its sizing,
 *     token policy, intrinsic states, keyboard and WCAG lists and figma.states are the starting point
 *   - --archetype alone: what most members share (states, token policy, WCAG criteria, props found in half the family)
 * Everything still to decide is a "TODO:" string. The contract is a draft: the owner approves it (owner gate) like any other.
 */
import fs from 'fs';
import path from 'path';

const argv = process.argv.slice(2);
const flag = (f: string) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : undefined; };
const name = argv.find((a, i) => !a.startsWith('--') && !['--archetype', '--like'].includes(argv[i - 1] ?? ''));
const dryRun = argv.includes('--dry-run');

if (!name) {
  console.error('Usage: pnpm contract <ComponentName> [--archetype <family>] [--like <Sibling>]');
  process.exit(1);
}
if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
  console.error(`"${name}" is not PascalCase. Use e.g. "Tooltip", "DatePicker".`);
  process.exit(1);
}

const kebabName = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

const contractsDir = path.resolve(import.meta.dirname, '../contracts/components');
const promptsDir = path.resolve(import.meta.dirname, '../evals/prompts');

const contractPath = path.join(contractsDir, `${name}.json`);
const promptPath = path.join(promptsDir, `${kebabName}-basic.md`);

if (fs.existsSync(contractPath)) {
  console.error(`❌ ${contractPath} already exists. Refusing to overwrite — edit it directly.`);
  process.exit(1);
}
if (fs.existsSync(promptPath)) {
  console.error(`❌ ${promptPath} already exists. Refusing to overwrite — edit it directly.`);
  process.exit(1);
}

type Contract = Record<string, any>;
const ARCHETYPES = ['overlays', 'feedback-status', 'form-selection', 'actions-navigation', 'text-input', 'data-display', 'layout', 'foundation'];
const likeName = flag('--like');
const all: Contract[] = fs.readdirSync(contractsDir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(contractsDir, f), 'utf8')));
const like = likeName ? all.find(c => c.name.toLowerCase() === likeName.toLowerCase()) : undefined;
if (likeName && !like) { console.error(`❌ --like ${likeName}: no contract with that name.`); process.exit(1); }
const archetype = flag('--archetype') ?? like?.archetype;
if (archetype && !ARCHETYPES.includes(archetype)) { console.error(`❌ --archetype ${archetype}: one of ${ARCHETYPES.join(', ')}.`); process.exit(1); }
if (like && archetype && like.archetype !== archetype) console.warn(`⚠️  ${like.name} is ${like.archetype}, not ${archetype}: its shared props are copied anyway.`);

/** The family template: what the members share, the --like sibling first. */
function template(): Partial<Contract> {
  if (!archetype) return {};
  const family = all.filter(c => c.archetype === archetype);
  const most = <T>(xs: T[]) => { const n = new Map<string, number>(); for (const x of xs) n.set(JSON.stringify(x), (n.get(JSON.stringify(x)) ?? 0) + 1); const best = [...n].sort((a, b) => b[1] - a[1])[0]; return best ? JSON.parse(best[0]) as T : undefined; };
  const shared = (lists: string[][]) => { const n = new Map<string, number>(); for (const l of lists) for (const x of new Set(l)) n.set(x, (n.get(x) ?? 0) + 1); return [...n].filter(([, k]) => k >= Math.max(2, lists.length / 2)).map(([x]) => x); };
  const conv = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../contracts/figma-conversion.json'), 'utf8'));
  const pattern = like ? (conv.patterns ?? []).find((p: { components: string[] }) => p.components.includes(like.name)) : undefined;
  // the props to copy: the sibling's ones its conversion pattern names (form-field: label, hideLabel, required…), else the
  // props half the family has
  const patternProps = pattern ? Object.keys(pattern.props).flatMap((k: string) => k.split(/\s*\/\s*/)) : [];
  const propNames = like ? (like.props ?? []).map((p: Contract) => p.name).filter((n: string) => patternProps.includes(n) || shared(family.map(c => (c.props ?? []).map((p: Contract) => p.name))).includes(n))
    : shared(family.map(c => (c.props ?? []).map((p: Contract) => p.name)));
  const source = like ? [like, ...family] : family;
  const props = propNames.map((n: string) => source.flatMap(c => c.props ?? []).find((p: Contract) => p.name === n)).filter(Boolean);
  // anatomy: the parts that render those props, renamed to the new prefix (checkbox-label → toggle-label)
  const likePrefix = like ? like.name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase() : null;
  const suffixes = new Set(['root', ...propNames.map((n: string) => (conv.partSuffix?.[n] ?? n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase())), 'required']);
  const anatomy = like ? (like.anatomy ?? []).filter((a: Contract) => a.part.startsWith(likePrefix + '-') && suffixes.has(a.part.slice(likePrefix!.length + 1)))
    .map((a: Contract) => ({ ...a, part: `${kebabName}-${a.part.slice(likePrefix!.length + 1)}`, description: a.description })) : [];
  const ref = like ?? undefined;
  return {
    states: { intrinsic: ref?.states?.intrinsic ?? most(family.map(c => c.states?.intrinsic ?? [])) ?? [], authored: (ref?.states?.authored ?? []).filter((s: Contract) => propNames.includes(s.name)) },
    ...(anatomy.length ? { anatomy: [...(anatomy.some((a: Contract) => a.part === `${kebabName}-root`) ? [] : [{ part: `${kebabName}-root`, element: 'div', description: 'TODO: root layout element.' }]), ...anatomy] } : {}),
    props,
    ...(ref?.sizing ? { sizing: ref.sizing } : {}),
    tokenPolicy: ref?.tokenPolicy ?? most(family.map(c => c.tokenPolicy)),
    a11y: { role: 'TODO', keyboardNav: ref?.a11y?.keyboardNav ?? [], wcag: ref?.a11y?.wcag ?? shared(family.map(c => c.a11y?.wcag ?? [])) },
    ...(ref?.figma?.states || pattern ? { figma: { states: ref?.figma?.states ?? pattern?.states ?? ['default'], properties: [] } } : {}),
    neverUseFor: [`TODO: an anti-pattern — compare with ${family.filter(c => c.name !== name).map(c => c.name).slice(0, 4).join(', ')} (pnpm helix archetype ${archetype})`],
  };
}
// the sibling's name in copied text becomes the new one (its parts, "The checkbox is…")
const renamed = (t: Partial<Contract>) => !like ? t : JSON.parse(JSON.stringify(t)
  .replaceAll(like.name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase() + '-', kebabName + '-')
  .replace(new RegExp(`\\b${like.name}\\b`, 'g'), name).replace(new RegExp(`\\b${like.name.toLowerCase()}\\b`, 'g'), name.toLowerCase()));
const fromFamily = renamed(template());

const contract = {
  $schema: '../component.schema.json',
  name,
  version: '0.1.0',
  status: 'draft',

  purpose: `TODO: one sentence — what ${name} is for, written from the user's perspective.`,
  // The family it belongs to (schema enum) — pnpm verify:archetypes fails until it's one of them, and if the
  // family has a playbook (.ai/maps/archetypes/), the new component must be added to its decision tree.
  archetype: archetype ?? 'TODO: overlays | feedback-status | form-selection | actions-navigation | text-input | data-display | layout | foundation',

  neverUseFor: ['TODO: an anti-pattern this component must never be used for'],

  states: {
    intrinsic: ['hover', 'focus', 'active'],
    authored: [],
  },

  anatomy: [
    { part: `${kebabName}-root`, element: 'div', description: 'TODO: root layout element.' },
  ],

  props: [],

  sizing: {
    height: {
      mode: 'fixed',
      values: {},
      unit: 'px',
      note: 'TODO: use the shared control/field scale from ADR-002 › Sizes, or document a local exception.',
    },
    width: {
      default: 'hug',
      modes: {
        hug: 'Width shrinks to content.',
        fill: 'Width expands to 100% of container.',
        fixed: 'Explicit value set by the consumer.',
      },
    },
  },

  tokenPolicy: {
    allowed: ['color.fill', 'color.text', 'color.border', 'spacing', 'radius', 'fontSize'],
    forbidden: ['primitive.color'],
  },

  a11y: {
    role: 'TODO',
    keyboardNav: [],
    wcag: [],
  },
  ...fromFamily,
};

const promptStub = `---
id: ${kebabName}-basic
category: component-selection
difficulty: easy
turns: 1
---

# Prompt

TODO: a natural-language task an agent would ask for that should use ${name}.

# Success criteria

- [ ] Imports \`${name}\` from \`@helixds/react\`
- [ ] TODO: canonical prop usage, taken from \`contracts/components/${name}.json\` once it's filled in

# Escape hatches (partial credit)

- TODO: legitimate but non-ideal outputs

# Invalid patterns (auto-fail)

- TODO: anti-synonyms and hallucinated props to catch, from \`.ai/maps/prop-map.md\`

# Expected output shape

\`\`\`tsx
// TODO: reference implementation. \`pnpm eval:run\` scores this against the criteria
// above — if it doesn't score 100%, the criteria are written ambiguously.
\`\`\`
`;

if (argv.includes('--dry-run')) { console.log(JSON.stringify(contract, null, 2)); process.exit(0); }
fs.mkdirSync(contractsDir, { recursive: true });
fs.mkdirSync(promptsDir, { recursive: true });
fs.writeFileSync(contractPath, JSON.stringify(contract, null, 2) + '\n');
fs.writeFileSync(promptPath, promptStub);

console.log(`✅ Scaffolded:`);
console.log(`   contracts/components/${name}.json`);
console.log(`   evals/prompts/${kebabName}-basic.md`);
if (archetype) {
  console.log(`\nFrom the ${archetype} family${like ? ` (like ${like.name})` : ''}: ${contract.props.length} props${like ? ` (${contract.props.map((p: Contract) => p.name).join(', ')})` : ''}, ${contract.anatomy.length} parts, states, token policy, a11y${'figma' in contract ? ', figma.states' : ''}.`);
  console.log(`Then add ${name} to .ai/maps/archetypes/${archetype}.md (components list + decision tree) — pnpm verify:archetypes checks it.`);
}
console.log(`\nNext: fill in every TODO and the rest of the contract's purpose/states/anatomy/props/tokenPolicy/sizing,`);
console.log(`then the eval's Success criteria/Invalid patterns, then run:`);
console.log(`   pnpm verify:contract`);
console.log(`   pnpm eval:run --prompt ${kebabName}-basic`);
