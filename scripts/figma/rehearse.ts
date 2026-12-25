/**
 * A rehearsal of `pnpm figma:build`: the same scripts, audit included, run on a fake Figma (fake-figma.ts) that holds this
 * repo's tokens as variables (real light and dark values), its text styles and the sets of the Helix components used inside.
 * figma:build prints what it finds before anything touches the real file, so a gap is fixed in code or in the spec while it
 * costs seconds, not a Figma call and a review round. It can't see a render: the audit still runs in Figma.
 */
import fs from 'fs';
import path from 'path';
import { fakeFigma, runScript } from './fake-figma.ts';
import type { plan } from './build.ts';

type Plan = ReturnType<typeof plan>;
const root = path.resolve(import.meta.dirname, '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'packages/tokens/src/tokens.json'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'packages/tokens/dist/helix.css'), 'utf8');

// every --helix-* value, light and dark, its var() chain followed
const darkAt = css.indexOf(':root[data-theme="dark"]');
const decls = (c: string) => new Map([...c.matchAll(/(--helix-[\w-]+):\s*([^;]+);/g)].map(m => [m[1]!, m[2]!.trim()]));
const light = decls(css.slice(0, darkAt)), dark = decls(css.slice(darkAt, css.indexOf('}', darkAt)));
const valueOf = (name: string, isDark = false): string => { const v = (isDark && dark.get(name)) || light.get(name) || ''; const ref = v.match(/^var\((--helix-[\w-]+)\)$/)?.[1]; return ref ? valueOf(ref, isDark) : v; };
const rgb = (v: string) => { const h = v.match(/^#([0-9a-f]{6})/i)?.[1]; return h ? { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 } : { r: 0.5, g: 0.5, b: 0.5 }; };
const px = (v: string) => (/rem$/.test(v) ? parseFloat(v) * 16 : parseFloat(v));

// the file's variables as tokens-to-figma creates them: Theme colors, Semantic and Primitives numbers
// A group's tokens by their levels joined with dashes, as the Figma file names them (spacing component-xs, text style
// body-m-regular); a $root token (DTCG 2025.10) takes its group's name.
const flatKeys = (node: Record<string, any> = {}, at: string[] = []): string[] => Object.entries(node).flatMap(([k, v]) =>
  (k.startsWith('$') && k !== '$root') || !v || typeof v !== 'object' ? []
    : '$value' in v ? [[...at, ...(k === '$root' ? [] : [k])].join('-')] : flatKeys(v, k === '$root' ? at : [...at, k]));
function fileVariables() {
  const out: { name: string; collection: string; value: unknown; dark?: unknown }[] = [];
  for (const k of light.keys()) if (k.startsWith('--helix-color-')) out.push({ name: k.slice('--helix-color-'.length).replace(/-/g, '/'), collection: 'Theme', value: rgb(valueOf(k)), dark: rgb(valueOf(k, true)) });
  for (const group of ['spacing', 'size', 'radius', 'borderWidth']) for (const k of flatKeys(tokens.semantic[group])) out.push({ name: `${group}/${k.replace(/-/g, '/')}`, collection: 'Semantic', value: 4 });
  for (const group of ['spacing', 'size', 'radius']) for (const k of flatKeys(tokens.primitive[group])) out.push({ name: `${group}/${k}`, collection: 'Primitives', value: 4 });
  return out;
}
const textStyles = flatKeys(tokens.semantic.textStyle).map(k => {
  const p = k.split('-'), cap = (s: string) => s[0]!.toUpperCase() + s.slice(1), v = (x: string) => valueOf(`--helix-textStyle-${k}-${x}`);
  return { name: ['textStyle', ...p].join('/'), style: cap(p.at(-1)!), fontSize: px(v('fontSize')), lineHeight: /px|rem/.test(v('lineHeight')) ? px(v('lineHeight')) : Number(v('lineHeight')) * px(v('fontSize')), fontWeight: Number(v('fontWeight')) };
});
// the other Helix components in the file, with the properties figma-map.json gives them
const map = JSON.parse(fs.readFileSync(path.join(root, '.ai/maps/figma-map.json'), 'utf8')).components as Record<string, Record<string, { figma: { name: string; type: string; values?: string[] }[] | null }>>;
// a component with no code of its own (ListItem, MenuItem): its properties as the file has them (pnpm figma:snapshot)
const figmaProps = JSON.parse(fs.readFileSync(path.join(root, '.ai/figma-props.json'), 'utf8')).components as Record<string, { properties: { name: string; type: string; values?: string[] }[] }>;
// the size code draws a set at (its blueprint's first variant), so an instance of it is as big here as in Figma
const sizeOf = (name: string) => { const f = `.ai/figma-blueprint/${name}.json`; if (!fs.existsSync(f)) return undefined; const t = Object.values(JSON.parse(fs.readFileSync(f, 'utf8')).trees ?? {})[0] as { size?: { w: number; h: number } } | undefined; return t?.size; };
const fileComponents = (names: string[]) => names.map(name => ({ ...fileComponent(name), size: sizeOf(name) }));
const fileComponent = (name: string) => {
  if (!map[name]) { const props = figmaProps[name]!.properties; return { name, axes: Object.fromEntries(props.filter(p => p.type === 'VARIANT').map(p => [p.name, p.values!])), props: props.filter(p => p.type !== 'VARIANT') }; }
  const props = Object.values(map[name]!).flatMap(p => p.figma ?? []);
  return { name, axes: { ...Object.fromEntries(props.filter(p => p.type === 'VARIANT').map(p => [p.name, p.values!])), state: ['default', 'hover'] }, props: props.filter(p => p.type !== 'VARIANT') };
};

const iconsIn = (p: Plan) => [...new Set(['IconPlus', ...(JSON.stringify(p.build.variants).match(/"(?:name|icon)":"Icon[A-Za-z0-9]+"/g)?.map(s => s.split('"')[3]!) ?? [])])];
/** A file as Helix's is before this component is built. */
export const helixFile = (p: Plan) => fakeFigma({ variables: fileVariables(), textStyles, icons: iconsIn(p), components: fileComponents(p.build.uses.filter(u => map[u] || figmaProps[u])) });

export type Audit = { pass: boolean; counts: Record<string, number>; issues: Record<string, string[]> };
/** Runs the calls in order: the build's result (its last call), and the audit, in that call or in its own. */
export async function rehearse(calls: string[], figma: unknown): Promise<{ result: any; audits: Audit[] }> {
  let result: any;
  const audits: Audit[] = [];
  for (const c of calls) {
    const r = await runScript(c, figma);
    if (r.error) throw new Error(r.error);
    if (r.issues) audits.push(r); else result = r;
  }
  if (result?.audit) audits.push(result.audit);
  return { result, audits };
}
/** Every finding once, `check: what`. */
export const findings = (audits: Audit[]) => audits.flatMap(a => Object.entries(a.issues).flatMap(([check, list]) => list.map(x => `${check}: ${x}`)));
