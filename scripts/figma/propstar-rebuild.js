/**
 * Rebuild a component's Propstar table from the one already on its page, through the Figma MCP `use_figma` tool —
 * when an axis left the set (a hide{Part} VARIANT that became a BOOLEAN, rule hide-boolean) or to redraw it with today's
 * label rule (the variant axis by value alone). Paste with CONFIG = { setId, drop: ['hideLabel'] } filled in.
 * Reads the old table's row / column / group labels (`prop=value · prop=value`), drops the `drop` axes, merges rows that
 * become the same, takes the set's default variant as the base, then runs propstar.js's drawing code (below the marker).
 */
const CONFIG0 = __CONFIG__;
const set0 = await figma.getNodeByIdAsync(CONFIG0.setId); const t0 = set0.parent;
if (!t0.name?.startsWith('❖')) throw new Error('no Propstar table around ' + set0.name);
const axes = Object.keys(set0.componentPropertyDefinitions).filter(k => set0.componentPropertyDefinitions[k].type === 'VARIANT');
const parse = s => Object.fromEntries(s.split(' · ').map(p => p.includes('=') ? p.split('=') : ['variant', p]).filter(([k]) => !CONFIG0.drop.includes(k) && axes.includes(k)));
const show = p => Object.entries(p).map(([k, v]) => `${k}=${v}`).join(' · ');
const L = t0.children.filter(n => n.name === 'Label').map(n => ({ r: n.gridRowAnchorIndex, c: n.gridColumnAnchorIndex, span: n.gridColumnSpan, s: n.findOne(x => x.type === 'TEXT').characters }));
const hasGroups = L.some(l => l.r === 0 && l.c > 0 && l.span > 1) || (L.some(l => l.r === 1 && l.c > 0) && L.some(l => l.r === 0 && l.c > 0));
const hdr = hasGroups ? 2 : 1;
const R = []; for (const l of L.filter(l => l.c === 0 && l.r >= hdr).sort((a, b) => a.r - b.r)) { const props = parse(l.s); const label = show(props) || '—'; if (!R.some(r => r.label === label)) R.push({ label, props }); }
const groupL = L.filter(l => hasGroups && l.r === 0 && l.c > 0).sort((a, b) => a.c - b.c);
const C = L.filter(l => l.r === hdr - 1 && l.c > 0).sort((a, b) => a.c - b.c).map(l => { const g = groupL.find(g => l.c >= g.c && l.c < g.c + g.span); return { label: show(parse(l.s)), props: { ...(g ? parse(g.s) : {}), ...parse(l.s) } }; });
let G = groupL.map(g => [show(parse(g.s)), g.span]);
// a group made only of a dropped axis (Switch's hideLabel=false / true) leaves empty, repeated groups: merge them —
// keep each column once and drop the group header when no group label is left
if (G.length && G.every(([l]) => !l)) {
  const seen = new Set(); for (let i = C.length - 1; i >= 0; i--) { const k = JSON.stringify(C[i].props); if (seen.has(k)) C.splice(i, 1); else seen.add(k); }
  G = [];
}
const base = Object.fromEntries(Object.entries(set0.defaultVariant.variantProperties).filter(([k]) => !CONFIG0.drop.includes(k)));
const CONFIG = { setId: CONFIG0.setId, rows: R, cols: C, groups: G, base };
// ── propstar.js drawing code ──
const set = await figma.getNodeByIdAsync(CONFIG.setId); let page = set; while (page.type !== 'PAGE') page = page.parent; await figma.setCurrentPageAsync(page);
let doc = set.parent, x = set.x, y = set.y;
if (doc.name?.startsWith('❖')) { const t = doc; doc = t.parent; x = t.x; y = t.y; doc.appendChild(set); t.remove(); }
const PURPLE = { r: 151 / 255, g: 71 / 255, b: 1 }; await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
const vOf = (r, c) => set.children.find(v => Object.entries({ ...CONFIG.base, ...r.props, ...c.props }).every(([k, x]) => v.variantProperties[k] === x));
const rows = CONFIG.rows, cols = CONFIG.cols, groups = CONFIG.groups ?? [];
// a variant's drawn extent: its own box plus any absolute layer that hangs outside it (an open Select's listbox)
const ext = v => { if (!v) return { w: 0, h: 0 }; let w = v.width, h = v.height; const o = v.absoluteTransform; for (const n of v.findAll(n => n.layoutPositioning === 'ABSOLUTE')) { const t = n.absoluteTransform; w = Math.max(w, t[0][2] - o[0][2] + n.width); h = Math.max(h, t[1][2] - o[1][2] + n.height); } return { w, h }; };
const colW = cols.map(c => Math.max(0, ...rows.map(r => ext(vOf(r, c)).w)) + 48), rowH = rows.map(r => Math.max(0, ...cols.map(c => ext(vOf(r, c)).h)) + 48);
const headerH = groups.length ? [42, 25] : [25];
const table = figma.createFrame(); table.name = '❖ ' + set.name; table.fills = []; table.clipsContent = false; table.layoutMode = 'GRID';
table.gridRowCount = headerH.length + rows.length; table.gridColumnCount = 1 + cols.length; table.gridRowGap = 0; table.gridColumnGap = 0;
// a label shows the value alone for the main look axis (neutral, not variant=neutral) — every other prop keeps prop=value,
// since a bare true/false says nothing (owner's decision 2026-12-15)
const bare = s => s.replace(/\bvariant=/g, '');
const mk = s0 => { const s = bare(s0); const t = figma.createText(); t.fontName = { family: 'Inter', style: 'Medium' }; t.fontSize = 12; t.characters = s; t.fills = [{ type: 'SOLID', color: PURPLE }]; return t; };
const place = (n, r, c, span = 1) => { table.appendChildAt(n, r, c); if (span > 1) n.gridColumnSpan = span; n.layoutSizingHorizontal = 'FILL'; n.layoutSizingVertical = 'FILL'; };
let labelW = 0; rows.forEach((r, i) => { const f = figma.createAutoLayout('HORIZONTAL', { name: 'Label' }); f.fills = []; f.paddingTop = f.paddingBottom = f.paddingRight = 10; f.primaryAxisAlignItems = 'MAX'; f.counterAxisAlignItems = 'CENTER'; f.appendChild(mk(r.label)); labelW = Math.max(labelW, f.width); place(f, headerH.length + i, 0); });
let gc = 0; for (const [g, span] of groups) { const f = figma.createAutoLayout('VERTICAL', { name: 'Label' }); f.fills = []; f.primaryAxisAlignItems = 'MAX'; f.counterAxisAlignItems = 'CENTER'; f.paddingLeft = f.paddingRight = 10; f.itemSpacing = 13; f.appendChild(mk(g)); const br = figma.createFrame(); br.name = 'Bracket'; br.fills = []; br.strokes = [{ type: 'SOLID', color: PURPLE }]; br.strokeTopWeight = 1; br.strokeLeftWeight = 1; br.strokeRightWeight = 1; br.strokeBottomWeight = 0; br.resize(10, 14); f.appendChild(br); br.layoutSizingHorizontal = 'FILL'; place(f, 0, 1 + gc, span); gc += span; }
cols.forEach((c, i) => { const f = figma.createAutoLayout('VERTICAL', { name: 'Label' }); f.fills = []; f.primaryAxisAlignItems = 'MAX'; f.counterAxisAlignItems = 'CENTER'; f.paddingLeft = f.paddingRight = 10; f.paddingBottom = 10; f.appendChild(mk(c.label)); colW[i] = Math.max(colW[i], f.width); place(f, headerH.length - 1, 1 + i); }); // a column is never narrower than its label
rows.forEach((r, ri) => cols.forEach((c, ci) => { const cell = figma.createAutoLayout('HORIZONTAL', { name: 'Instance' }); cell.paddingTop = cell.paddingBottom = cell.paddingLeft = cell.paddingRight = 24; cell.strokes = vOf(r, c) ? [{ type: 'SOLID', color: PURPLE }] : []; cell.strokeWeight = 1; cell.dashPattern = [10, 5]; cell.fills = []; place(cell, headerH.length + ri, 1 + ci); }));
[...headerH, ...rowH].forEach((v, i) => { table.gridRowSizes[i].type = 'FIXED'; table.gridRowSizes[i].value = v; }); [labelW, ...colW].forEach((v, i) => { table.gridColumnSizes[i].type = 'FIXED'; table.gridColumnSizes[i].value = v; });
table.primaryAxisSizingMode = 'AUTO'; table.counterAxisSizingMode = 'AUTO';
doc.insertChild(doc.children.indexOf(set), table); table.x = x; table.y = y; table.appendChild(set); set.layoutPositioning = 'ABSOLUTE';
const colX = i => labelW + colW.slice(0, i).reduce((a, b) => a + b, 0), rowY = i => headerH.reduce((a, b) => a + b, 0) + rowH.slice(0, i).reduce((a, b) => a + b, 0);
set.x = colX(0); set.y = rowY(0);
rows.forEach((r, ri) => cols.forEach((c, ci) => { const v = vOf(r, c); if (!v) return; v.x = colX(ci) - colX(0) + 24; v.y = rowY(ri) - rowY(0) + (rowH[ri] - ext(v).h) / 2; }));
set.resize(colW.reduce((a, b) => a + b, 0), rowH.reduce((a, b) => a + b, 0));
const unplaced = set.children.filter(v => !rows.some(r => cols.some(c => vOf(r, c) === v))).map(v => v.name);
// The page's doc card (scripts/figma/doc-card.js) is auto-layout and hugs the new table; an old free-form doc frame is resized
// to fit. The card's title and description are doc-card.js's job — never set.description (that's the conversion note).
if (doc.type === 'FRAME' && doc.layoutMode === 'NONE') doc.resize(Math.max(table.x + table.width, ...doc.children.filter(n => n.type === 'TEXT').map(t => t.width)), table.y + table.height);
return { table: table.id, unplaced, rows: rows.length, cols: cols.length };
