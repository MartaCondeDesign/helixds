/**
 * hide{Part} VARIANT → BOOLEAN {part}. (contracts/figma-conversion.json → rule hide-boolean, owner's decision 2026-12-15)
 * through the Figma MCP `use_figma` tool. Paste with CONFIG filled in:
 *   { setId, prop: 'hideLabel', part: 'label', sameLook?: { resize: { drawnEverywhere: 'vertical', drawnOnce: ['horizontal', 'both'] } } }
 * 1. instances of a hide{Part}=true variant are moved to its hide{Part}=false twin (and get {part}.=false at the end)
 * 2. the hide{Part}=true variants are removed and the axis dropped from every variant's name
 * 3. BOOLEAN {part}. (default on) is added and bound to the visibility of the part's layer ({prefix}-{part}) in every variant
 * 4. sameLook: the drawnOnce values are kept only at the set's default variant (variants.sameLook)
 * Then run reorder-props.js (the helper goes right before the property it shows) and propstar.js, and audit.
 */
const CONFIG = __CONFIG__;
const set = await figma.getNodeByIdAsync(CONFIG.setId); let page = set; while (page.type !== 'PAGE') page = page.parent; await figma.setCurrentPageAsync(page);
const { prop, part } = CONFIG;
const key = v => Object.entries(v.variantProperties).filter(([k]) => k !== prop).map(([k, x]) => `${k}=${x}`).join(', ');
const twin = new Map(set.children.filter(v => v.variantProperties[prop] === 'false').map(v => [key(v), v]));
// fonts of every text an instance might carry, so swapping keeps its overrides
const fonts = new Set(); for (const t of set.findAll(n => n.type === 'TEXT')) for (const s of t.getStyledTextSegments(['fontName'])) fonts.add(JSON.stringify(s.fontName));
for (const f of fonts) await figma.loadFontAsync(JSON.parse(f));
// 1 · move instances off the hidden variants
const moved = [];
for (const v of set.children.filter(v => v.variantProperties[prop] === 'true')) {
  const to = twin.get(key(v)); if (!to) throw new Error(`no ${prop}=false twin for ${v.name}`);
  for (const i of await v.getInstancesAsync()) { i.swapComponent(to); moved.push(i.id); }
}
// 2 · remove the hidden variants, drop the axis
let removed = 0;
for (const v of [...set.children]) if (v.variantProperties[prop] === 'true') { v.remove(); removed++; }
for (const v of set.children) v.name = key(v);
// 4 · sameLook: the look-alike values only at the default variant
const DEFAULT = { 'value.': ['empty'], invalid: ['false'], fullWidth: ['false'], disabled: ['false'], isLoading: ['false'], state: ['default'] };
let trimmed = 0;
for (const [axis, { drawnOnce }] of Object.entries(CONFIG.sameLook ?? {})) {
  for (const val of drawnOnce) {
    const vs = set.children.filter(v => v.variantProperties[axis] === val);
    const isDefault = v => Object.entries(v.variantProperties).every(([k, x]) => k === axis || !DEFAULT[k] || DEFAULT[k].includes(x));
    const keep = vs.find(isDefault); if (!keep) throw new Error(`no default variant for ${axis}=${val}`);
    for (const v of vs) if (v !== keep) { for (const i of await v.getInstancesAsync()) i.swapComponent(keep); v.remove(); trimmed++; }
  }
}
// 3 · the BOOLEAN on the part's layer
const name = `${part}.`;
const boolKey = set.addComponentProperty(name, 'BOOLEAN', true);
const missing = [];
for (const v of set.children) {
  const layer = v.findOne(n => n.type !== 'TEXT' && new RegExp(`-${part}$`).test(n.name)) ?? v.findOne(n => new RegExp(`-${part}$`).test(n.name));
  if (!layer) { missing.push(v.name); continue; }
  layer.visible = true;
  layer.componentPropertyReferences = { ...(layer.componentPropertyReferences ?? {}), visible: boolKey };
}
for (const id of moved) { const i = await figma.getNodeByIdAsync(id); if (i) i.setProperties({ [boolKey]: false }); }
return { set: set.name, variants: set.children.length, removed, trimmed, moved, missing, boolKey };
