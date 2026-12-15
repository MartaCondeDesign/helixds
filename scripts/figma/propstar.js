/**
 * Propstar table — lay a component set out as rows × columns (contracts/figma-conversion.json → variants.propstar)
 * through the Figma MCP `use_figma` tool. Paste with CONFIG filled in:
 *   { setId, rows: [{ props }], cols: [{ props }], base: { ...props } }
 * A cell shows the variant whose props = base + row.props + col.props; cells with no such variant stay empty.
 * (scripts/figma/propstar-rebuild.js fills rows / cols / base in from the table already on the page.)
 *
 * Grouped headers (owner's layout 2026-12-15): every axis is its property name in bold with a bracket over its values,
 * nested from the outermost axis (the one that changes least) inwards. Columns read top to bottom — name, bracket,
 * values underneath; rows read the same way turned 90° — the name vertical, a bracket, the values beside it.
 * Horizontal groups stay horizontal, vertical groups stay vertical. A look flag drawn only at state=default
 * (disabled, isLoading — and indeterminate, which can't be checked) is its own group: `disabled ⎴ true` beside
 * `state ⎴ default hover focus`, never `disabled=false` repeated over every state.
 * Frames are named `Axis · {prop}` and `Value · {prop}={value}` — the audit's propstar check reads those names.
 * Replaces the set's current table (if any) in place and resizes the set to fit; the page's doc card (doc-card.js) hugs it.
 */
const CONFIG = __CONFIG__;
// ── drawing ── (propstar-rebuild.js runs everything below this line after building CONFIG)
const set = await figma.getNodeByIdAsync(CONFIG.setId); let page = set; while (page.type !== 'PAGE') page = page.parent; await figma.setCurrentPageAsync(page);
let doc = set.parent, x = set.x, y = set.y;
if (doc.name?.startsWith('❖')) { const t = doc; doc = t.parent; x = t.x; y = t.y; doc.appendChild(set); t.remove(); }
const PURPLE = { r: 151 / 255, g: 71 / 255, b: 1 };
await figma.loadFontAsync({ family: 'Inter', style: 'Medium' }); await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
const rows = CONFIG.rows, cols = CONFIG.cols, base = CONFIG.base ?? {};
// each variant looked up once by its props (Chart has 347: searching the set per cell, per pass, timed out)
const keyOf = p => Object.keys(p).sort().map(k => k + '=' + p[k]).join(',');
const vcache = new Map();
const vOf = (r, c) => { const want = { ...base, ...r.props, ...c.props }; const k = keyOf(want); if (vcache.has(k)) return vcache.get(k);
  const v = set.children.find(v => Object.entries(want).every(([a, x]) => v.variantProperties[a] === x)); vcache.set(k, v); return v; };
// a variant's drawn extent: its own box plus any absolute layer that hangs outside it (an open Select's listbox)
const ecache = new Map();
const ext = v => { if (!v) return { w: 0, h: 0 }; if (ecache.has(v.id)) return ecache.get(v.id); let w = v.width, h = v.height; const o = v.absoluteTransform; for (const n of v.findAll(n => n.layoutPositioning === 'ABSOLUTE')) { const t = n.absoluteTransform; w = Math.max(w, t[0][2] - o[0][2] + n.width); h = Math.max(h, t[1][2] - o[1][2] + n.height); } const e = { w, h }; ecache.set(v.id, e); return e; };

// ── header levels: which axes each row / column shows, outermost first ──
const FLAGS = { disabled: ['state', 'invalid', 'isLoading', 'indeterminate'], isLoading: ['state', 'invalid', 'disabled'], indeterminate: ['checked'] };
const levelsOf = items => {
  const keys = [...new Set(items.flatMap(i => Object.keys(i.props)))].filter(k => new Set(items.map(i => i.props[k])).size > 1);
  const changes = k => items.reduce((n, it, i) => n + (i && items[i - 1].props[k] !== it.props[k] ? 1 : 0), 0);
  const order = keys.map((k, i) => [k, changes(k), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([k]) => k);
  return items.map(it => {
    const p = { ...it.props }; const drop = new Set(Object.keys(p).filter(k => !keys.includes(k)));
    for (const [f, fixes] of Object.entries(FLAGS)) {
      if (p[f] === 'true') fixes.forEach(k => drop.add(k));                       // disabled ⎴ true — no state, no invalid=false
      else if (p[f] === 'false' && fixes.some(k => k in p && !drop.has(k))) drop.add(f); // state ⎴ … says enabled already
    }
    return order.filter(k => k in p && !drop.has(k)).map(k => [k, p[k]]);
  });
};
const rowL = levelsOf(rows), colL = levelsOf(cols);
const DR = Math.max(0, ...rowL.map(l => l.length)), DC = Math.max(0, ...colL.map(l => l.length));
const LAB = 2 * DR, HDR = 2 * DC;
const table = figma.createFrame(); table.name = '❖ ' + set.name; table.fills = []; table.clipsContent = false; table.layoutMode = 'GRID';
table.gridRowCount = HDR + rows.length; table.gridColumnCount = LAB + cols.length; table.gridRowGap = 0; table.gridColumnGap = 0;
const place = (n, r, c, rs = 1, cs = 1) => { table.appendChildAt(n, r, c); if (cs > 1) n.gridColumnSpan = cs; if (rs > 1) n.gridRowSpan = rs; n.layoutSizingHorizontal = 'FILL'; n.layoutSizingVertical = 'FILL'; };
const txt = (s, bold) => { const t = figma.createText(); t.fontName = { family: 'Inter', style: bold ? 'Semi Bold' : 'Medium' }; t.fontSize = 12; t.characters = s; t.fills = [{ type: 'SOLID', color: PURPLE }]; return t; };
const bracket = vertical => { const b = figma.createFrame(); b.name = 'Bracket'; b.fills = []; b.strokes = [{ type: 'SOLID', color: PURPLE }];
  b.strokeTopWeight = 1; b.strokeLeftWeight = 1; b.strokeRightWeight = vertical ? 0 : 1; b.strokeBottomWeight = vertical ? 1 : 0; b.resize(vertical ? 8 : 10, vertical ? 10 : 8); return b; };
const sizes = { labW: Array(LAB).fill(0), hdrH: Array(HDR).fill(0) };
const same = (a, b, n) => a.length >= n && b.length >= n && a.slice(0, n).every(([k, v], i) => b[i][0] === k && b[i][1] === v);
// draw one header side: vertical = the row header (left), else the column header (top)
const header = (L, D, vertical, at) => {
  for (let lv = 0; lv < D; lv++) {
    for (let i = 0; i < L.length;) { // axis name + bracket over its run
      if (L[i].length <= lv) { i++; continue; }
      let j = i + 1; while (j < L.length && L[j].length > lv && same(L[i], L[j], lv) && L[j][lv][0] === L[i][lv][0]) j++;
      const k = L[i][lv][0], f = figma.createAutoLayout(vertical ? 'HORIZONTAL' : 'VERTICAL', { name: 'Axis · ' + k }); f.fills = [];
      f.primaryAxisAlignItems = 'MAX'; f.counterAxisAlignItems = 'CENTER'; f.itemSpacing = 6;
      if (vertical) { f.paddingTop = f.paddingBottom = 10; f.paddingLeft = 6; } else { f.paddingLeft = f.paddingRight = 10; f.paddingTop = 6; }
      const t = txt(k, true); if (vertical) t.rotation = 90; f.appendChild(t); const b = bracket(vertical); f.appendChild(b);
      if (vertical) { sizes.labW[2 * lv] = Math.max(sizes.labW[2 * lv], f.width); place(f, at + i, 2 * lv, j - i, 1); b.layoutSizingVertical = 'FILL'; }
      else { sizes.hdrH[2 * lv] = Math.max(sizes.hdrH[2 * lv], f.height); place(f, 2 * lv, at + i, 1, j - i); b.layoutSizingHorizontal = 'FILL'; }
      i = j;
    }
    for (let i = 0; i < L.length;) { // the values; a run that ends here reaches down (or right) to the cells
      if (L[i].length <= lv) { i++; continue; }
      let j = i + 1; while (j < L.length && L[j].length > lv && same(L[i], L[j], lv + 1)) j++;
      const last = L.slice(i, j).every(l => l.length === lv + 1), reach = last ? 2 * D - (2 * lv + 1) : 1;
      const [k, v] = L[i][lv], f = figma.createAutoLayout('HORIZONTAL', { name: `Value · ${k}=${v}` }); f.fills = [];
      f.primaryAxisAlignItems = vertical ? 'MAX' : 'CENTER'; f.counterAxisAlignItems = vertical ? 'CENTER' : 'MAX';
      if (vertical) { f.paddingLeft = 6; f.paddingRight = 10; } else { f.paddingLeft = f.paddingRight = 10; f.paddingBottom = 10; }
      f.appendChild(txt(v));
      if (vertical) { if (reach === 1) sizes.labW[2 * lv + 1] = Math.max(sizes.labW[2 * lv + 1], f.width); place(f, at + i, 2 * lv + 1, j - i, reach); }
      else { if (reach === 1) sizes.hdrH[2 * lv + 1] = Math.max(sizes.hdrH[2 * lv + 1], f.height); if (j - i === 1) colMin[at + i - LAB] = Math.max(colMin[at + i - LAB] ?? 0, f.width); place(f, 2 * lv + 1, at + i, reach, j - i); }
      i = j;
    }
  }
};
const colMin = [];
header(rowL, DR, true, HDR); header(colL, DC, false, LAB);
const colW = cols.map((c, i) => Math.max(colMin[i] ?? 0, Math.max(0, ...rows.map(r => ext(vOf(r, c)).w)) + 48)), rowH = rows.map(r => Math.max(0, ...cols.map(c => ext(vOf(r, c)).h)) + 48);
rows.forEach((r, ri) => cols.forEach((c, ci) => { const cell = figma.createAutoLayout('HORIZONTAL', { name: 'Instance' }); cell.paddingTop = cell.paddingBottom = cell.paddingLeft = cell.paddingRight = 24; cell.strokes = vOf(r, c) ? [{ type: 'SOLID', color: PURPLE }] : []; cell.strokeWeight = 1; cell.dashPattern = [10, 5]; cell.fills = []; place(cell, HDR + ri, LAB + ci); }));
const labW = sizes.labW.map(w => Math.max(w, 1)), hdrH = sizes.hdrH.map(h => Math.max(h, 1));
[...hdrH, ...rowH].forEach((v, i) => { table.gridRowSizes[i].type = 'FIXED'; table.gridRowSizes[i].value = v; });
[...labW, ...colW].forEach((v, i) => { table.gridColumnSizes[i].type = 'FIXED'; table.gridColumnSizes[i].value = v; });
table.primaryAxisSizingMode = 'AUTO'; table.counterAxisSizingMode = 'AUTO';
doc.insertChild(doc.children.indexOf(set), table); table.x = x; table.y = y; table.appendChild(set); set.layoutPositioning = 'ABSOLUTE';
const L0 = labW.reduce((a, b) => a + b, 0), H0 = hdrH.reduce((a, b) => a + b, 0);
const colX = i => L0 + colW.slice(0, i).reduce((a, b) => a + b, 0), rowY = i => H0 + rowH.slice(0, i).reduce((a, b) => a + b, 0);
set.x = colX(0); set.y = rowY(0);
rows.forEach((r, ri) => cols.forEach((c, ci) => { const v = vOf(r, c); if (!v) return; v.x = colX(ci) - colX(0) + 24; v.y = rowY(ri) - rowY(0) + (rowH[ri] - ext(v).h) / 2; }));
set.resize(Math.max(1, colW.reduce((a, b) => a + b, 0)), Math.max(1, rowH.reduce((a, b) => a + b, 0)));
const placedIds = new Set(); rows.forEach(r => cols.forEach(c => { const v = vOf(r, c); if (v) placedIds.add(v.id); }));
const unplaced = set.children.filter(v => !placedIds.has(v.id)).map(v => v.name);
// The page's doc card (scripts/figma/doc-card.js) is auto-layout and hugs the new table; an old free-form doc frame is resized
// to fit. The card's title and description are doc-card.js's job — never set.description (that's the conversion note).
if (doc.type === 'FRAME' && doc.layoutMode === 'NONE') doc.resize(Math.max(table.x + table.width, ...doc.children.filter(n => n.type === 'TEXT').map(t => t.width)), table.y + table.height);
return { table: table.id, unplaced, rows: rows.length, cols: cols.length };
