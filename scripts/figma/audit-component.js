/**
 * Figma component audit — run through the Figma MCP `use_figma` tool (Plugin API), never by hand.
 * Paste this file's contents as the `code` argument, with SET_ID / PAGE_ID / EXPECTED filled in
 * (see .ai/skills/components-to-figma.md → "Phase 6 — Audit"). Returns a JSON report; `pass` must be true
 * before figma-sync.json may record the component as synced.
 *
 * Checks, on every variant of the COMPONENT_SET:
 *   1 colors     every visible SOLID fill/stroke is bound to a `Theme` variable — no hex, no Primitives
 *   2 spacing    every non-zero padding / itemSpacing / counterAxisSpacing / corner radius is bound to a
 *                variable — no literal numbers (negative itemSpacing is reported too: it's a layout hack)
 *   3 spacers    no empty FRAME/RECTANGLE used as a spacer (no children, no visible fill/stroke) — spacing
 *                is auto-layout padding/gap bound to a spacing variable, never a node
 *   4 states     the set has a `state` axis whose values include every state in EXPECTED.states
 *                (from the contract: intrinsic hover/focus/active + authored ones like disabled/invalid)
 *   5 parity     with EXPECTED.colors (from `pnpm figma:expected <Name>`, real computed styles from the
 *                browser), the resolved fill/stroke/text color of each listed part matches code in light
 *                AND dark mode (±5 per 0–255 channel). A root fill is compared as its COMPOSITE: the root's
 *                own fill with any `state-layer` child (the Figma stand-in for a CSS color-mix) blended on top.
 *   7 fallback   every bound paint's plain `color` (what Figma falls back to in some renders) equals the
 *                variable's resolved value — a black fallback made edited main components render black
 *   6 border     a layer that has a border in one variant has it in every variant, at the same weight —
 *                a border never appears/disappears between states, only its color changes (otherwise the
 *                component changes size; see .ai/maps/patterns/border-always.md)
 *                — and the border counts in the auto layout (strokesIncludedInLayout), like CSS border-box
 *   8 layout     with EXPECTED.layout (same file, measured in the browser): per variant, the root's height,
 *                padding, gap (itemSpacing) and corner radius, each icon's width/height, and each text layer's
 *                font size, line height, weight and family equal code's (±0.5px)
 *   9 binding    and each of those is bound to the RIGHT variable — the one code's token resolves to
 *                (EXPECTED.layout.*.figma, scripts/figma/token-chain.ts) — and each text layer uses the named
 *                Text Style code's typography comes from. Being bound to *a* variable with the same number
 *                isn't enough: change the token and Figma wouldn't follow.
 *  10 clip       in a variant that draws the focus ring (state=focus / open) every frame around the ring layer has
 *                Clip Content off (a clipping parent cuts the ring) and the ring layer keeps it on (Figma only draws a
 *                shadow's spread on a clipping frame) — contracts/figma-conversion.json → variants.focusClip
 *  10b ring     the focus indicator is where code draws it, in every state code shows it: an outline → a ring;
 *               a spread-only box-shadow glow (a field's focus and open) → that spread on that layer; none where code has none
 *  10c inside    an absolute layer (a chevron) stays inside its parent at every width (fullWidth): anchored to its side
 *  13 toggles    every BOOLEAN shows something: the layer it toggles isn't inside a hidden layer, nothing inside a
 *                toggled part is hidden with no toggle of its own, and it toggles the same part in every variant
 *  14 names      every variant's name lists the axes in the set's property order
 *  12 lists      contracts/figma-conversion.json → listCount: the count belongs to the component that draws the items.
 *                In a list set (a VARIANT named in listCount.props: Menu, CheckboxGroup…) every nested item instance
 *                rests at state=default — hover/press/selected are the item's own states (itemsAtRest). A component
 *                that hands its list to another (EXPECTED.delegates, e.g. { options: 'Menu' } for Select) has no count
 *                property and holds an exposed instance of that component in every open variant (owner).
 */
const SET_ID = '__SET_ID__';
const PAGE_ID = '__PAGE_ID__';
const EXPECTED = __EXPECTED__; // { states: [...], colors: { "<variant name>": { "<layer name>": { fill, stroke, text } (light), dark: {...} } } }

// SET_ID may be the component set or the page holding it (figma-sync.json records pages for some components).
let set = await figma.getNodeByIdAsync(SET_ID);
if (set.type === 'PAGE') { await figma.setCurrentPageAsync(set); set = set.findAllWithCriteria({ types: ['COMPONENT_SET'] })[0]; }
// PAGE_ID may be left as is: the set's own page is found by walking up.
let page = PAGE_ID.startsWith('__') ? set : await figma.getNodeByIdAsync(PAGE_ID);
while (page && page.type !== 'PAGE') page = page.parent;
await figma.setCurrentPageAsync(page);
// A plain COMPONENT (Tooltip, Modal, a layout composition) is its own single variant.
const VARIANTS = set.type === 'COMPONENT_SET' ? set.children : [set];
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const colById = Object.fromEntries(cols.map(c => [c.id, c]));
const vars = await figma.variables.getLocalVariablesAsync();
const varById = Object.fromEntries(vars.map(v => [v.id, v]));
const theme = cols.find(c => c.name === 'Theme');
const issues = { colors: [], spacing: [], spacers: [], states: [], parity: [], border: [], fallback: [], layout: [], binding: [], clip: [], ring: [], propstar: [], lists: [], docCard: [], toggles: [], names: [] };
const where = (variant, node) => `${variant.name} › ${node === variant ? '(root)' : node.name}`;

function checkPaints(variant, node, key) {
  const paints = node[key];
  if (!Array.isArray(paints)) return;
  for (const p of paints) {
    if (p.type !== 'SOLID' || p.visible === false) continue;
    const id = p.boundVariables?.color?.id;
    if (!id) { issues.colors.push(`${where(variant, node)}: ${key} is a raw color, not a variable`); continue; }
    const coll = colById[varById[id]?.variableCollectionId]?.name;
    if (coll !== 'Theme') issues.colors.push(`${where(variant, node)}: ${key} bound to ${coll}:${varById[id]?.name} — must be a Theme variable`);
    const r = varById[id]?.resolveForConsumer(node)?.value;
    if (r && [r.r - p.color.r, r.g - p.color.g, r.b - p.color.b].some(d => Math.abs(d) > 0.02)) issues.fallback.push(`${where(variant, node)}: ${key} fallback color differs from the variable's value — rebuild the paint with color = resolved value`);
  }
}
const SPACING_KEYS = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing'];
const RADIUS_KEYS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];
function checkSpacing(variant, node) {
  if ('layoutMode' in node && node.layoutMode !== 'NONE') {
    for (const k of SPACING_KEYS) {
      if (k === 'counterAxisSpacing' && node.layoutWrap !== 'WRAP') continue;
      const v = node[k];
      if (typeof v !== 'number' || v === 0) continue;
      if (v < 0) issues.spacing.push(`${where(variant, node)}: ${k} is negative (${v}) — a layout hack, rebuild the structure instead`);
      else if (!node.boundVariables?.[k]) issues.spacing.push(`${where(variant, node)}: ${k} = ${v} is a literal — bind a spacing variable`);
    }
  }
  for (const k of RADIUS_KEYS) {
    if (typeof node[k] === 'number' && node[k] > 0 && !node.boundVariables?.[k]) { issues.spacing.push(`${where(variant, node)}: ${k} = ${node[k]} is a literal — bind a radius variable`); break; }
  }
}
function isSpacer(node) {
  if (!['FRAME', 'RECTANGLE'].includes(node.type)) return false;
  if ('children' in node && node.children.length) return false;
  const visible = arr => Array.isArray(arr) && arr.some(p => p.visible !== false);
  return !visible(node.fills) && !visible(node.strokes);
}
function walk(variant, node) {
  checkPaints(variant, node, 'fills');
  checkPaints(variant, node, 'strokes');
  checkSpacing(variant, node);
  if (node !== variant && node.name !== 'state-layer' && isSpacer(node)) issues.spacers.push(`${where(variant, node)}: empty ${node.type} used as spacing — use padding/gap bound to a spacing variable`);
  if ('children' in node && node.type !== 'INSTANCE') for (const c of node.children) walk(variant, c);
}
for (const variant of VARIANTS) walk(variant, variant);
// 10 clip — the focus ring is a spread shadow outside the control: the frames around it must not clip it, and the
// ring layer itself must (Figma only draws a shadow's spread on a clipping frame)
const hasRing = n => (n.effects || []).some(e => e.type === 'DROP_SHADOW' && e.visible !== false && (e.spread || 0) > 0);
// 10b ring — the focus indicator is where and how code draws it, in every state code shows it: an outline (Button)
// → a ring in that variant; a spread-only box-shadow glow (form fields, focus AND open) → that spread on that layer
// (only with an expected file measured since rings are: one from before has no ring rows, so it can't say "none")
const ringsKnown = !!EXPECTED.colors && Object.values(EXPECTED.colors).some(c => Object.values(c.light ?? {}).some(p => p.ring));
if (ringsKnown) for (const variant of VARIANTS) {
  const want = Object.entries(EXPECTED.colors).find(([k]) => k === variant.name)?.[1]?.light ?? {};
  const rings = Object.entries(want).filter(([, p]) => p.ring);
  const glow = rings.find(([, p]) => p.ring.startsWith('glow:') ) , outline = rings.some(([, p]) => p.ring === 'outline');
  const drawn = [variant, ...variant.findAll(n => 'effects' in n && n.type !== 'INSTANCE')].filter(hasRing);
  if (outline) { if (!drawn.length) issues.ring.push(`${variant.name}: code draws a focus outline here — no ring in Figma`); }
  else if (glow) {
    const [layer, p] = glow, spread = Number(p.ring.slice(5));
    const node = layer === '(root)' ? variant : variant.findOne(n => n.name === layer);
    const fx = node && (node.effects || []).find(e => e.type === 'DROP_SHADOW' && e.visible !== false && (e.spread || 0) > 0);
    if (!fx) issues.ring.push(`${variant.name}: code shows a ${spread}px focus glow on ${layer} — Figma has none there${drawn.length ? ` (it's on ${drawn.map(n => n === variant ? '(root)' : n.name).join(', ')})` : ''}`);
    else if (fx.spread !== spread) issues.ring.push(`${where(variant, node)}: focus glow spread ${fx.spread} ≠ code ${spread}`);
  } else if (Object.keys(want).length && drawn.length) issues.ring.push(`${variant.name}: a focus ring in Figma where code shows none`);
}
// 10c inside — an absolute layer (a field's chevron) sits inside its parent at every width: fullWidth moves the parent's
// edge, so a layer placed at code's x for 320px falls outside a 600px field unless it's anchored to its side.
// A floating surface (it casts a shadow, ADR-002 › Elevation: an open Menu under its field) hangs outside on purpose: skipped
// So does a layer code itself places outside its parent (a tooltip's bubble beside its trigger): the builder marks it
const floats = n => ('effects' in n && n.effects.some(e => e.type === 'DROP_SHADOW' && e.visible !== false && e.radius > 0)) || n.getSharedPluginData('helix', 'outside') === 'code';
for (const variant of VARIANTS) for (const n of variant.findAll(n => n.layoutPositioning === 'ABSOLUTE' && n.name !== 'state-layer' && !floats(n))) {
  const p = n.parent;
  if (!p || !('width' in p)) continue;
  if (n.x < -0.5 || n.y < -0.5 || n.x + n.width > p.width + 0.5 || n.y + n.height > p.height + 0.5) issues.layout.push(`${where(variant, n)}: outside its parent ${p.name} (x ${Math.round(n.x)}, width ${Math.round(n.width)} in ${Math.round(p.width)}) — anchor it to its side (constraints)`);
}
for (const variant of VARIANTS) {
  const st = variant.variantProperties?.state;
  if (st !== 'focus' && st !== 'open') continue;
  const rings = [variant, ...variant.findAll(n => 'clipsContent' in n && n.type !== 'INSTANCE')].filter(hasRing);
  for (const r of rings) {
    if (!r.clipsContent) issues.clip.push(`${where(variant, r)}: the ring layer has Clip Content off — Figma drops the shadow's spread; turn it on`);
    for (let a = r.parent; a && a !== variant.parent; a = a.parent) {
      if (a.clipsContent) issues.clip.push(`${where(variant, a)}: Clip Content is on around the focus ring — it cuts the ring; turn it off`);
      if (a === variant) break;
    }
  }
}

// 6 border — per layer name: present everywhere at one weight, or nowhere
const strokeByLayer = {};
for (const variant of VARIANTS) {
  const visit = n => {
    if (n.type === 'VECTOR') return; // a drawn line (Spinner's rays), not a border: its weight follows the icon stroke rule per size
    const key = n === variant ? '(root)' : n.name;
    // a hidden stroke still counts as a border: code's transparent border keeps the size (border-always.md)
    const has = Array.isArray(n.strokes) && n.strokes.length > 0;
    // per-side borders (a bottom-only divider) have a mixed strokeWeight: compare the four sides instead
    const weight = typeof n.strokeWeight === 'symbol' ? [n.strokeTopWeight, n.strokeRightWeight, n.strokeBottomWeight, n.strokeLeftWeight].join('/') : `${n.strokeWeight}`;
    // grouped by orientation: a border that turns with the layout (Tabs' list line: bottom when horizontal, right
    // when vertical, as code draws it) is the same border on another side, not a state adding one (owner 2026-12-26)
    ((strokeByLayer[key] ??= {})[variant.variantProperties?.orientation ?? ''] ??= []).push(has ? weight : 'none');
    // code is border-box: the border takes space (1 border + padding = the distance to the content). An
    // auto-layout frame whose stroke sits outside the layout is 2px narrower and its content 1px closer to
    // the edge than in code — Badge, Input and Textarea had exactly this.
    // EXPECTED.borderOutsideLayout: true = the root, a string = the layer of that name (owner-approved, expected-styles.ts)
    const outsideOk = EXPECTED.borderOutsideLayout === true ? n === variant : n.name === EXPECTED.borderOutsideLayout;
    if (has && n.layoutMode && n.layoutMode !== 'NONE' && n.type !== 'INSTANCE' && n.strokesIncludedInLayout === false && !outsideOk)
      issues.border.push(`${where(variant, n)}: border not included in the auto layout — set strokesIncludedInLayout = true (CSS border-box)`);
    if ('children' in n && n.type !== 'INSTANCE') n.children.forEach(visit);
  };
  visit(variant);
}
for (const [layer, byOrientation] of Object.entries(strokeByLayer)) {
  const groups = Object.values(byOrientation).map(w => [...new Set(w)]);
  const bad = groups.find(g => g.length > 1);
  if (bad) { issues.border.push(`${layer}: border ${bad.join(' / ')} across variants — keep the border in every state and change only its color`); continue; }
  // across orientations the same border may sit on another side: same presence, same side weights in any order
  const sides = w => w === 'none' ? 'none' : w.split('/').map(Number).sort((x, y) => x - y).join('/');
  const all = [...new Set(groups.map(g => g[0]))];
  if (all.length > 1 && new Set(all.map(sides)).size > 1) issues.border.push(`${layer}: border ${all.join(' / ')} across orientations — the same border, turned with the layout, is the only difference allowed`);
}

// 4 states
const axes = set.type === 'COMPONENT_SET' ? set.componentPropertyDefinitions : {};
const stateAxis = axes.state?.variantOptions ?? [];
// a component with no states but its resting one (PageHeader, Card…) needs no state axis
const onlyDefault = (EXPECTED.states ?? []).every(s => s === 'default');
for (const s of EXPECTED.states ?? []) if (!(onlyDefault && !stateAxis.length) && !stateAxis.includes(s)) issues.states.push(`missing state=${s} (has: ${stateAxis.join(', ') || 'no state axis'})`);

// 5 parity — resolve colors in light and dark through a temporary instance
const toHex = c => '#' + [c.r, c.g, c.b].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
async function paintRgb(node, p) {
  const id = p.boundVariables?.color?.id;
  if (!id) return p.color;
  const v = await figma.variables.getVariableByIdAsync(id);
  return v.resolveForConsumer(node).value;
}
async function resolvedColor(node, key, part = false) {
  let p = (node[key] || []).find(x => x.type === 'SOLID' && x.visible !== false);
  // A part with no fill of its own shows code's `color` through what it holds: an icon instance's vector
  // stroke (currentColor), or the text inside a wrapper frame that carries the part's own spacing.
  if (!p && part && key === 'fills' && node.type !== 'TEXT' && 'findOne' in node) {
    const inner = node.findOne(n => n.type === 'TEXT' || n.type === 'VECTOR');
    const solid = paints => (paints || []).find(x => x.type === 'SOLID' && x.visible !== false);
    p = inner && (inner.type === 'TEXT' ? solid(inner.fills) : solid(inner.strokes) ?? solid(inner.fills)); // outline icon: stroke · filled: fill
    if (p) node = inner;
  }
  if (!p) return null;
  let c = await paintRgb(node, p);
  // composite: a state-layer child (absolute rectangle, layer opacity) blended over the root fill
  if (key === 'fills' && 'children' in node) {
    const layer = node.children.find(n => n.name === 'state-layer' && n.visible !== false);
    const lp = layer && (layer.fills || []).find(x => x.type === 'SOLID' && x.visible !== false);
    if (lp) { const o = await paintRgb(layer, lp); const a = layer.opacity * (lp.opacity ?? 1); c = { r: o.r * a + c.r * (1 - a), g: o.g * a + c.g * (1 - a), b: o.b * a + c.b * (1 - a) }; }
  }
  return toHex(c);
}
if (EXPECTED.colors && theme) {
  const frame = figma.createFrame(); frame.name = '__audit_tmp__'; frame.x = -20000;
  try {
    for (const mode of ['light', 'dark']) {
      const modeId = theme.modes.find(m => m.name === mode).modeId;
      frame.setExplicitVariableModeForCollection(theme, modeId);
      for (const [variantName, parts] of Object.entries(EXPECTED.colors)) {
        // matched by its prop=value pairs, not the exact name: the axis order in a name is the set's, not the measurement's,
        // and an axis code doesn't measure (a list-count like options=2…7) matches every variant that has the other pairs
        const pairsOf = n => n.split(', ').filter(Boolean);
        const comps = variantName === '' && VARIANTS.length === 1 ? VARIANTS : VARIANTS.filter(c => pairsOf(variantName).every(p => pairsOf(c.name).includes(p)));
        if (!comps.length) { issues.parity.push(`variant "${variantName}" not found`); continue; }
        for (const comp of comps) {
        const inst = comp.createInstance(); frame.appendChild(inst);
        // optional parts hidden by a BOOLEAN property don't exist in an instance — show them all so they're checked too
        const owner = comp.parent?.type === 'COMPONENT_SET' ? comp.parent : comp;
        const on = Object.fromEntries(Object.entries(owner.componentPropertyDefinitions).filter(([, d]) => d.type === 'BOOLEAN').map(([k]) => [k, true]));
        if (Object.keys(on).length) inst.setProperties(on);
        const want = mode === 'light' ? parts.light : parts.dark;
        for (const [layer, props] of Object.entries(want || {})) {
          const node = layer === '(root)' ? inst : inst.findOne(n => n.name === layer);
          if (!node) { issues.parity.push(`${variantName} › ${layer}: layer missing`); continue; }
          for (const [prop, hex] of Object.entries(props)) {
            if (prop === 'ring') continue; // the focus indicator: check 10b
            const key = prop === 'stroke' ? 'strokes' : 'fills';
            const got = await resolvedColor(node, key, layer !== '(root)' && hex !== 'none'); // a part with no fill in code: its own fill, not its text's
            const close = (a, b) => a && b && [1, 3, 5].every(i => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= 5);
            // A transparent border in code is still a border (border-always.md): in Figma it's a stroke in the
            // same color as the fill underneath, so it's invisible but keeps the size — accept that too.
            // A transparent fill sits on the page, so fill/page reads the same — and Figma needs a fill there to
            // cast a focus ring's spread shadow (ghost Button/IconButton focus). Accepted only bound to fill/page.
            const pagePaint = key === 'fills' && (node.fills || []).find(x => x.type === 'SOLID' && x.visible !== false);
            const onPage = !!pagePaint && varById[pagePaint.boundVariables?.color?.id]?.name === 'fill/page';
            const transparentOk = hex === 'none' && (got === null || onPage || (key === 'strokes' && close(got, await resolvedColor(node, 'fills'))));
            if (hex === 'none' ? !transparentOk : !close(got, hex)) issues.parity.push(`${mode} ${comp.name} › ${layer} ${prop}: Figma ${got ?? 'none'} ≠ code ${hex}`);
          }
        }
        inst.remove();
        }
      }
    }
  } finally { frame.remove(); }
}

// 8 layout + 9 binding
const norm = s => String(s).toLowerCase().replace(/[\s/.\-]+/g, '.').replace(/^\.|\.$/g, '');
// code token → the names a correct Figma variable can have: with or without its category prefix
// (semantic.color.fill.page → fill/page in Theme; semantic.spacing.component.l → spacing/component/l)
const accepted = target => { const rest = target.split('.').slice(1); return [norm(rest.join('.')), norm(rest.slice(1).join('.'))]; };
const FIGMA_KEY = { height: 'height', width: 'width', paddingTop: 'paddingTop', paddingRight: 'paddingRight', paddingBottom: 'paddingBottom', paddingLeft: 'paddingLeft', itemSpacing: 'itemSpacing', cornerRadius: 'topLeftRadius' };
const WEIGHT = { thin: 100, extralight: 200, light: 300, regular: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 };
async function figmaValue(node, prop) {
  if (prop === 'fontSize') return node.fontSize;
  if (prop === 'lineHeight') return node.lineHeight?.unit === 'PIXELS' ? node.lineHeight.value : node.lineHeight?.unit === 'PERCENT' ? Math.round(node.fontSize * node.lineHeight.value) / 100 : 'auto';
  if (prop === 'fontWeight') return node.fontWeight ?? WEIGHT[norm(node.fontName?.style ?? '').replace(/\./g, '')];
  if (prop === 'fontFamily') return node.fontName?.family;
  return node[FIGMA_KEY[prop]];
}
if (EXPECTED.layout) {
  const pairs = key => key.split(', ').filter(Boolean);
  for (const [key, layers] of Object.entries(EXPECTED.layout)) {
    const variants = VARIANTS.filter(v => pairs(key).every(p => v.name.split(', ').includes(p)));
    if (!variants.length) { issues.layout.push(`no variant matches "${key}"`); continue; }
    for (const variant of variants) {
      for (const [layer, props] of Object.entries(layers)) {
        const part = layer === '(root)' ? variant : variant.findOne(n => n.name === layer);
        if (!part) { issues.layout.push(`${variant.name} › ${layer}: layer missing`); continue; }
        // typography is read off the text itself when the part is a frame wrapping it (its own spacing)
        const text = part.type === 'TEXT' ? part : ('findOne' in part ? part.findOne(n => n.type === 'TEXT') : null);
        for (const [prop, want] of Object.entries(props)) {
          const node = (prop === 'textStyle' || ['fontSize', 'lineHeight', 'fontWeight', 'fontFamily'].includes(prop)) && text ? text : part;
          if (prop === 'textStyle') {
            const style = node.textStyleId && typeof node.textStyleId === 'string' ? await figma.getStyleByIdAsync(node.textStyleId) : null;
            if (!style) issues.binding.push(`${variant.name} › ${layer}: no Text Style — code's typography is "${want}"`);
            else if (norm(style.name) !== norm(want)) issues.binding.push(`${variant.name} › ${layer}: Text Style "${style.name}" — code's typography is "${want}"`);
            continue;
          }
          const got = await figmaValue(node, prop);
          // borderOutsideLayout (see expected-styles.ts): Figma's root padding counts from the outer edge, code's
          // from inside the border — compare against code + border, within the 1px a token can't split.
          const outerLayer = EXPECTED.borderOutsideLayout === true ? '(root)' : EXPECTED.borderOutsideLayout;
          const outer = !!outerLayer && layer === outerLayer && /^padding/.test(prop) && typeof want.value === 'number';
          const ok = outer ? typeof got === 'number' && Math.abs(got - (want.value + (typeof node.strokeWeight === 'number' ? node.strokeWeight : 1))) <= 1
            : typeof want.value === 'number' ? typeof got === 'number' && Math.abs(got - want.value) <= 0.5 : norm(got) === norm(want.value);
          if (!ok) issues.layout.push(`${variant.name} › ${layer} ${prop}: Figma ${got ?? 'none'} ≠ code ${want.value}${want.token ? ` (${want.token})` : ''}`);
          // Typography binds through the Text Style above; boxes and icons bind each property to a variable.
          if (want.figma && FIGMA_KEY[prop]) {
            const id = node.boundVariables?.[FIGMA_KEY[prop]]?.id;
            const v = id && await figma.variables.getVariableByIdAsync(id);
            if (!v) issues.binding.push(`${variant.name} › ${layer} ${prop}: not bound — code uses ${want.figma}`);
            else if (!accepted(want.figma).includes(norm(v.name))) issues.binding.push(`${variant.name} › ${layer} ${prop}: bound to ${colById[v.variableCollectionId]?.name}/${v.name} — code uses ${want.figma}`);
          }
        }
      }
    }
  }
}

// 11 propstar — the ❖ {Name} table is regenerated whenever a variant or property changes (scripts/figma/propstar.js):
// every variant has a cell, and every header names an axis / value the set really has (no stale labels). Headers are
// grouped (owner's layout 2026-12-15): frames `Axis · {prop}` (bold name + bracket) and `Value · {prop}={value}`;
// a table still drawn with the old `Label` frames is out of date.
{
  const table = set.parent?.name?.startsWith('❖') ? set.parent : null;
  const axes = Object.fromEntries(Object.entries(set.componentPropertyDefinitions).filter(([, d]) => d.type === 'VARIANT').map(([k, d]) => [k, d.variantOptions]));
  if (!table) { if (Object.keys(axes).length) issues.propstar.push('no ❖ property table around the set — run scripts/figma/propstar.js'); }
  else {
    if (table.children.some(n => n.name === 'Label')) issues.propstar.push('old prop=value labels — redraw the table with grouped headers (scripts/figma/propstar-rebuild.js)');
    for (const n of table.children) {
      const a = n.name.match(/^Axis · (.+)$/), v = n.name.match(/^Value · ([^=]+)=(.*)$/);
      if (a && !axes[a[1]]) issues.propstar.push(`header "${a[1]}" is not a variant property of the set — regenerate the table`);
      if (v && !axes[v[1]]?.includes(v[2])) issues.propstar.push(`header ${v[1]}=${v[2]} is not a value of the set — regenerate the table`);
      const t = n.findOne?.(x => x.type === 'TEXT')?.characters;
      if ((a && t !== a[1]) || (v && t !== v[2])) issues.propstar.push(`header frame "${n.name}" shows "${t}" — regenerate the table`);
    }
    const placed = set.children.filter(v => v.x >= 0 && v.y >= 0).length;
    if (placed < set.children.length) issues.propstar.push(`${set.children.length - placed} variant(s) outside the table`);
  }
}

// 11b doc card — the page is one card (scripts/figma/doc-card.js, owner's layout 2026-10-22): title, description,
// divider and doc-body, white and rounded, with the set's table inside. Only a component that has its own page.
{
  let card = set; while (card && !(card.parent?.type === 'PAGE')) card = card.parent;
  const own = card && card.name.trim() === set.name;
  if (own || card?.findOne(n => n.name === 'doc-header')) {
    const names = card.children.map(n => n.name);
    for (const part of ['doc-header', 'doc-divider', 'doc-body']) if (!names.includes(part)) issues.docCard.push(`no ${part} in the page's card — run scripts/figma/doc-card.js (pnpm figma:doc-cards ${card.name.trim()})`);
    if (card.layoutMode !== 'VERTICAL') issues.docCard.push('the card is not a vertical auto-layout');
    const fill = card.fills?.[0]?.boundVariables?.color?.id;
    if (!fill || varById[fill]?.name !== 'fill/page') issues.docCard.push('the card fill is not bound to fill/page');
    const desc = card.findOne(n => n.name === 'doc-description');
    if (desc && (!desc.characters.trim() || desc.characters.includes('contracts/'))) issues.docCard.push('the description is empty or a conversion note — it must be the .doc.ts purpose');
  }
}

// 12 lists — the count belongs to the component that draws the items (listCount.owner / itemsAtRest)
{
  const LIST_PROPS = ['options', 'actions', 'avatars', 'items'];
  const axes = set.type === 'COMPONENT_SET' ? Object.entries(set.componentPropertyDefinitions).filter(([, d]) => d.type === 'VARIANT').map(([k]) => k) : [];
  if (axes.some(a => LIST_PROPS.includes(a)))
    for (const v of VARIANTS) for (const it of v.findAll(n => n.type === 'INSTANCE')) {
      let st; try { st = it.componentProperties?.state?.value; } catch (e) {}
      if (['hover', 'press', 'selected'].includes(st)) issues.lists.push(`${where(v, it)}: nested item at state=${st} — items inside a list rest at default; ${st} is the item's own state (itemsAtRest)`);
    }
  for (const [prop, to] of Object.entries(EXPECTED.delegates ?? {})) {
    if (axes.includes(prop)) issues.lists.push(`${prop} is a property of the set — ${to} draws the items and owns the count (list-delegated): remove it`);
    const open = VARIANTS.filter(v => v.variantProperties?.state === 'open');
    for (const v of open.length ? open : VARIANTS) {
      const n = v.findOne(n => n.type === 'INSTANCE' && (n.mainComponent?.parent?.type === 'COMPONENT_SET' ? n.mainComponent.parent.name : n.mainComponent?.name) === to);
      if (!n) issues.lists.push(`${v.name}: no nested ${to} instance — the list is drawn by ${to} (list-delegated)`);
      else if (!n.isExposedInstance) issues.lists.push(`${where(v, n)}: the ${to} instance isn't exposed — the designer can't pick its ${prop} count`);
    }
  }
}

// 13 toggles — every BOOLEAN shows something when switched on, the same way in every variant (Select's selected
// variants once had description./errorMessage. bound to a text inside a hidden frame: toggling showed nothing)
if (set.type === 'COMPONENT_SET') {
  const defs = set.componentPropertyDefinitions;
  const bools = Object.keys(defs).filter(k => defs[k].type === 'BOOLEAN');
  const layerOf = {}; // property → layer names it toggles, per variant
  // a layer hidden in some variants only is hidden by a variant on purpose (hideLabel=true hides the label and the
  // required mark in it) — only a layer hidden in every variant swallows the toggle for good
  const shownSomewhere = new Set();
  for (const v of VARIANTS) for (const n of v.findAll(x => x.visible)) shownSomewhere.add(n.name);
  for (const v of VARIANTS) {
    for (const n of v.findAll(x => x.type !== 'INSTANCE' || x.parent?.type !== 'INSTANCE')) {
      const ref = n.componentPropertyReferences?.visible;
      if (ref) {
        (layerOf[ref] ??= new Set()).add(n.name);
        for (let a = n.parent; a && a !== v; a = a.parent) if (!a.visible && !shownSomewhere.has(a.name)) { issues.toggles.push(`${where(v, n)}: toggled by ${ref.split('#')[0]} but inside the hidden layer "${a.name}" — switching it on shows nothing; bind the toggle to "${a.name}"`); break; }
      } else if (!n.visible) {
        for (let a = n.parent; a && a !== v; a = a.parent) if (a.componentPropertyReferences?.visible) { issues.toggles.push(`${where(v, n)}: hidden with no toggle inside "${a.name}" (toggled by ${a.componentPropertyReferences.visible.split('#')[0]}) — switching it on shows an empty part`); break; }
      }
    }
  }
  for (const b of bools) {
    const names = [...(layerOf[b] ?? [])];
    if (!names.length) issues.toggles.push(`${b.split('#')[0]}: toggles no layer`);
    else if (names.length > 1) issues.toggles.push(`${b.split('#')[0]}: toggles different layers across variants (${names.join(', ')}) — bind it to the same part in every variant`);
  }
}

// 14 names — each variant's name lists the axes in the set's property order (a set whose names mix orders can't be
// combined or matched by name: copying it as a template once dropped half its variants)
if (set.type === 'COMPONENT_SET') {
  const axes = Object.entries(set.componentPropertyDefinitions).filter(([, d]) => d.type === 'VARIANT').map(([k]) => k);
  const off = VARIANTS.filter(v => v.name !== axes.map(a => `${a}=${v.variantProperties[a]}`).join(', '));
  if (off.length) issues.names.push(`${off.length} variant name(s) not in the property order (${axes.join(', ')}), e.g. "${off[0].name}" — rename them`);
}

// a set too big for one call is audited in parts: the checks on the set itself are part 1's, the rest compare colors and layout
if (EXPECTED.part > 1) for (const k of Object.keys(issues)) if (!['parity', 'layout', 'binding'].includes(k)) issues[k] = [];
// the same finding in many variants is one line with how many have it: the whole list fits in one answer, so it's fixed in one go
const grouped = list => {
  const by = new Map();
  for (const s of list) {
    const m = s.match(/^((?:light|dark) )?([\w.]+=.*?) › (.*)$/);
    const k = m ? (m[1] ?? '') + m[3] : s;
    const e = by.get(k) ?? by.set(k, { n: 0, first: m?.[2] }).get(k); e.n++;
  }
  return [...by].map(([k, e]) => !e.first ? k : `${k} (${e.n > 1 ? `${e.n} variants, e.g. ` : ''}${e.first})`);
};
const counts = Object.fromEntries(Object.entries(issues).map(([k, v]) => [k, v.length]));
return { set: set.name, variants: VARIANTS.length, stateAxis, pass: Object.values(counts).every(n => n === 0), counts, issues: Object.fromEntries(Object.entries(issues).filter(([, v]) => v.length).map(([k, v]) => { const g = grouped(v); return [k, g.length > 60 ? [...g.slice(0, 60), `… ${g.length - 60} more`] : g]; })) };
