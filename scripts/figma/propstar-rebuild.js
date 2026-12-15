/**
 * Rebuild a component's Propstar table from the one already on its page, through the Figma MCP `use_figma` tool —
 * to redraw it with today's layout (grouped headers, owner 2026-12-15) or after an axis left the set (a hide{Part}
 * VARIANT that became a BOOLEAN, rule hide-boolean). It doesn't read the old labels: it reads where each variant sits.
 * Variants in one row share their top-to-bottom position, in one column their left edge; an axis that never changes
 * along a row is a row axis, along a column a column axis. `drop` axes are left out (rows / columns that become the same
 * merge). The set's default variant is the base. Then propstar.js's drawing code runs. Print it with:
 *   { sed "s|__CONFIG__|{ setId: '602:362', drop: [] }|" scripts/figma/propstar-rebuild.js; \
 *     sed '1,/── drawing ──/d' scripts/figma/propstar.js; }
 */
const CONFIG0 = __CONFIG__;
const set0 = await figma.getNodeByIdAsync(CONFIG0.setId);
const drop0 = CONFIG0.drop ?? [];
const defs0 = set0.componentPropertyDefinitions;
const axes0 = Object.keys(defs0).filter(k => defs0[k].type === 'VARIANT' && !drop0.includes(k));
const cluster = vals => { const s = [...new Set(vals)].sort((a, b) => a - b), out = []; for (const v of s) if (!out.length || v - out[out.length - 1] > 4) out.push(v); return v => out.findIndex((c, i) => v >= c - 4 && (i === out.length - 1 || v < out[i + 1] - 4)); };
// a row's variants are centred on their drawn extent (an open Select's listbox included), as propstar.js places them
const ext0 = v => { let h = v.height; const o = v.absoluteTransform; for (const n of v.findAll(n => n.layoutPositioning === 'ABSOLUTE')) h = Math.max(h, n.absoluteTransform[1][2] - o[1][2] + n.height); return h; };
const V = set0.children.map(v => ({ p: v.variantProperties, cx: v.x, cy: v.y + ext0(v) / 2 }));
const ri0 = cluster(V.map(v => v.cy)), ci0 = cluster(V.map(v => v.cx));
V.forEach(v => { v.r = ri0(v.cy); v.c = ci0(v.cx); });
const constAlong = key => a => { const by = {}; for (const v of V) { (by[v[key]] ??= new Set()).add(v.p[a]); } return Object.values(by).every(s => s.size === 1); };
const colAxes = axes0.filter(constAlong('c')), rowAxes = axes0.filter(a => !colAxes.includes(a) && constAlong('r')(a));
const pick = (p, ks) => Object.fromEntries(ks.map(k => [k, p[k]]));
const items = (key, ks) => { const out = []; for (const i of [...new Set(V.map(v => v[key]))].sort((a, b) => a - b)) { const props = pick(V.find(v => v[key] === i).p, ks); if (!out.some(o => JSON.stringify(o.props) === JSON.stringify(props))) out.push({ props }); } return out; };
const base0 = pick(set0.defaultVariant.variantProperties, axes0.filter(a => !colAxes.includes(a) && !rowAxes.includes(a)));
const CONFIG = { setId: CONFIG0.setId, rows: items('r', rowAxes), cols: items('c', colAxes), base: base0 };
