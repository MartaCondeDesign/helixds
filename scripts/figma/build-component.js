/**
 * Build a whole component set in ONE use_figma call — `pnpm figma:build <Name>` prints this file with BUILD filled in
 * (scripts/figma/build.ts, from the contract, .ai/maps/figma-map.json and .ai/figma-blueprint/{Name}.json), followed by
 * propstar.js's drawing code and doc-card.js, each in its own scope. Never paste it by hand: re-run the command.
 *
 * What it does, in this order (the phases of .ai/skills/components-to-figma.md, with every rule the audit checks built in):
 *   page      the component's page at its alphabetical place (ADR-004 › Alphabetical order), and its doc frame — refuses if a set named like
 *             the component is already there (a rebuild breaks the instances other components hold: do that on purpose)
 *   variants  one COMPONENT per variant, its layers named like the data-helix-part, each with its auto layout; every
 *             padding / gap / radius / border width / fixed size bound to the variable code's token resolves to; every
 *             text on its named Text Style; every fill / stroke / text / icon color bound to a Theme variable with the
 *             variable's real light value as the paint's own color (no black fallback); the border in every variant
 *             (border-always); the focus ring as two bound spread shadows with the clip rule (focusClip); icons as
 *             instances of the Icons page, stroke color and weight set before nesting
 *   set       ONE combineAsVariants call (never twice), the default variant first
 *   props     BOOLEAN / TEXT / INSTANCE_SWAP properties in Storybook's order, each wired to its layer in every variant,
 *             helper `name.` toggles before the property they show
 *   instances another Helix component inside this one (Calendar's IconButtons) is an instance of its own set: the variant with
 *             code's props, its texts and icon set; exposed when the contract's figma.childProps names that component
 * A set too big for one call comes in parts (BUILD.part): each part adds its variants to the doc frame and returns, the last one
 * combines them all. A part that ran is safe to run again (it skips the variants already there), and the last part refuses
 * to combine while any is missing.
 * Returns what it built and every gap it couldn't close (`todo`) — fix those, then run the audit (Phase 6).
 */
// build.ts pack(): whatever repeats is sent once, in a table, and `{ $: i }` stands for entry i — here each gets its own copy
const unpack = ({ table, data }) => (function u(x) {
  if (Array.isArray(x)) return x.map(u);
  if (!x || typeof x !== 'object') return x;
  return '$' in x ? u(table[x.$]) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, u(v)]));
})(data);
const BUILD = unpack(__BUILD__);
const built = await (async () => {
  const norm = s => String(s).toLowerCase().replace(/[\s/.\-]+/g, '.').replace(/^\.|\.$/g, '');
  const todo = [];
  // ── variables and styles, looked up the way the audit compares them (audit-component.js → accepted) ──
  const cols = Object.fromEntries((await figma.variables.getLocalVariableCollectionsAsync()).map(c => [c.id, c]));
  const vars = await figma.variables.getLocalVariablesAsync();
  const byNorm = new Map();
  for (const v of vars) { const k = norm(v.name); (byNorm.get(k) ?? byNorm.set(k, []).get(k)).push(v); }
  const varFor = (target, want) => {
    if (!target) return null;
    const rest = target.split('.').slice(1);
    for (const k of [norm(rest.join('.')), norm(rest.slice(1).join('.'))]) {
      const hits = (byNorm.get(k) ?? []).filter(v => !want || want.includes(cols[v.variableCollectionId]?.name));
      if (hits.length) return hits[0];
    }
    return null;
  };
  const styles = await figma.getLocalTextStylesAsync();
  const styleFor = key => styles.find(s => norm(s.name) === norm(key)) ?? null;
  const usedStyles = new Set();
  (function walk(n) { if (n.textStyle) usedStyles.add(n.textStyle); (n.children ?? []).forEach(walk); })({ children: BUILD.variants.map(v => v.tree) });
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  // texts with no Text Style (code's own typography): the font for each weight they use
  const STYLE = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };
  const fontOf = f => ({ family: f.family || 'Inter', style: STYLE[f.weight] ?? 'Regular' });
  const rawFonts = new Map();
  (function walk(n) { if (n.font) rawFonts.set(JSON.stringify(fontOf(n.font)), fontOf(n.font)); (n.children ?? []).forEach(walk); })({ children: BUILD.variants.map(v => v.tree) });
  for (const f of rawFonts.values()) await figma.loadFontAsync(f);
  for (const k of usedStyles) { const s = styleFor(k); if (s) await figma.loadFontAsync(s.fontName); else todo.push(`Text Style for ${k} is missing in Figma (tokens-to-figma Phase 6)`); }

  const THEME = ['Theme'];
  const rgbOf = (v, node) => { const val = v.resolveForConsumer(node).value; return { r: val.r, g: val.g, b: val.b }; };
  const paintOf = (target, node, where) => {
    const v = varFor(target, THEME);
    if (!v) { todo.push(`${where}: no Theme variable for ${target}`); return null; }
    return figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: rgbOf(v, node) }, 'color', v);
  };
  const bindNum = (node, prop, b, where) => {
    // a size can be a number by hand (ADR-002 › min/max): bound only when code names a token
    if (['width', 'height', 'minWidth', 'minHeight'].includes(prop)) { if (!b.figma) return; }
    const v = varFor(b.figma);
    if (v) node.setBoundVariable(prop === 'cornerRadius' ? 'topLeftRadius' : prop, v);
    else todo.push(`${where} ${prop}: ${b.figma ? `no Figma variable for ${b.figma}` : `${b.value}px comes from no token`}`);
    if (v && prop === 'cornerRadius') for (const c of ['topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) node.setBoundVariable(c, v);
  };

  // ── the page, at its alphabetical place, and its doc frame ──
  // the real page is called '✨ Icons': whatever comes before the name doesn't count
  const isIcons = p => p.name.replace(/^[^\p{L}\p{N}]+/u, '').trim() === 'Icons';
  let page = figma.root.children.find(p => p.name.trim() === BUILD.name);
  if (page) {
    await page.loadAsync();
    // a set, or one component with no variants (Modal) standing on its own
    if (page.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).some(s => s.name === BUILD.name && (s.type === 'COMPONENT_SET' || s.parent?.type !== 'COMPONENT_SET')))
      return { error: `${BUILD.name} already has a component set on its page. The builder only builds new sets: a rebuild deletes the instances other components hold. Rebuild on purpose (delete the old set first, with the owner) or change the set in place.` };
  } else {
    page = figma.createPage(); page.name = BUILD.name;
    const pages = figma.root.children, icons = pages.findIndex(p => isIcons(p));
    let at = pages.length - 1;
    for (let i = Math.max(icons + 1, 0); i < pages.length - 1; i++) {
      const n = pages[i].name.trim();
      if (n !== '-' && !n.startsWith('—') && n.localeCompare(BUILD.name, 'en', { sensitivity: 'base' }) > 0) { at = i; break; }
    }
    figma.root.insertChild(at, page);
  }
  await figma.setCurrentPageAsync(page);
  let doc = page.findChild(n => n.type === 'FRAME' && n.name.trim() === BUILD.name);
  if (!doc) { doc = figma.createFrame(); doc.name = BUILD.name; doc.fills = []; page.appendChild(doc); doc.x = 0; doc.y = 0; }

  // ── icons ──
  const iconsPage = figma.root.children.find(p => isIcons(p));
  if (iconsPage) await iconsPage.loadAsync();
  const iconComps = iconsPage ? iconsPage.findAllWithCriteria({ types: ['COMPONENT'] }) : [];
  const iconByName = new Map(iconComps.map(c => [c.name.replace(/^Icon/, ''), c]));

  // ── the sets of the Helix components used inside this one ──
  const sources = {};
  for (const name of BUILD.uses ?? []) {
    const p = figma.root.children.find(p => p.name.trim() === name);
    if (p) await p.loadAsync();
    const src = p && (p.findAllWithCriteria({ types: ['COMPONENT_SET'] }).find(s => s.name === name) ?? p.findAllWithCriteria({ types: ['COMPONENT'] }).find(s => s.name === name));
    if (!src) continue; // reported on each instance
    sources[name] = src;
    // writing an instance's text property needs the fonts its texts use
    const fonts = new Map(src.findAllWithCriteria({ types: ['TEXT'] }).filter(t => typeof t.fontName !== 'symbol').map(t => [t.fontName.family + t.fontName.style, t.fontName]));
    for (const f of fonts.values()) await figma.loadFontAsync(f);
  }
  const exposed = [];
  const makeInstance = (n, where) => {
    const { component, variant, props, expose } = n.of, src = sources[component];
    if (!src) { todo.push(`${where}: ${component} has no component in this file yet — a placeholder frame stands in: build ${component} first`); const f = figma.createFrame(); f.name = n.layer; f.fills = []; return f; }
    let main = src;
    if (src.type === 'COMPONENT_SET') {
      const want = { ...src.defaultVariant.variantProperties };
      for (const [k, v] of Object.entries(variant)) { if (k in want) want[k] = v; else todo.push(`${where}: ${component} has no variant property ${k}`); }
      const misses = c => Object.entries(want).filter(([k, v]) => c.variantProperties[k] !== v).map(([k, v]) => `${k}=${v}`);
      main = [...src.children].sort((a, b) => misses(a).length - misses(b).length)[0];
      if (misses(main).length) todo.push(`${where}: ${component} has no variant with ${misses(main).join(', ')} — ${main.name} stands in`);
    }
    const inst = main.createInstance();
    inst.name = n.layer;
    const keys = Object.keys(src.componentPropertyDefinitions), set = {};
    for (const [name, value] of Object.entries(props)) {
      const key = keys.find(k => k.replace(/#[^#]*$/, '') === name);
      const icon = value?.icon && iconByName.get(value.icon.replace(/^Icon/, ''));
      if (!key) todo.push(`${where}: ${component} has no property ${name}`);
      else if (value?.icon && !icon) todo.push(`${where}: icon ${value.icon} is not on the Icons page`);
      else set[key] = icon ? icon.id : value;
    }
    if (Object.keys(set).length) inst.setProperties(set);
    // a list's last row without its border (code: :last-child): the instance's own strokes, off
    if (n.of.noStroke) inst.strokes = [];
    if (expose) exposed.push(inst);
    return inst;
  };

  // ── one variant ──
  const ring = BUILD.ring;
  const makeNode = (n, vname, isRoot, comp) => {
    const where = `${vname} › ${n.layer}`;
    const p = n.paint ?? {};
    if (n.kind === 'text') {
      const t = figma.createText(); t.name = n.layer;
      const s = n.textStyle && styleFor(n.textStyle);
      if (s) t.textStyleId = s.id;
      else if (n.font) { // no Text Style in code: its own typography, as code draws it
        t.fontName = fontOf(n.font); t.fontSize = n.font.size; t.lineHeight = { unit: 'PIXELS', value: n.font.lineHeight };
        todo.push(`${where}: no Text Style in code (drawn at ${n.font.size}/${n.font.lineHeight} ${n.font.weight})`);
      } else if (n.textStyle !== undefined) todo.push(`${where}: no Text Style`);
      t.characters = n.text || ' ';
      t.textAlignHorizontal = n.textAlign ?? 'LEFT';
      const f = p.text && paintOf(p.text, comp, where); t.fills = f ? [f] : t.fills;
      if (p.opacity != null) t.opacity = p.opacity;
      return t;
    }
    if (n.kind === 'instance') return makeInstance(n, where);
    if (n.kind === 'icon') {
      const name = n.icon?.name?.replace(/^Icon/, '');
      const main = name && iconByName.get(name);
      if (!main && n.icon?.svg) { // a drawing of its own, not a Tabler icon (Spinner's rays): its paths, stroked like an icon
        const size = n.icon.size || 16;
        const art = figma.createNodeFromSvg(n.icon.svg);
        art.name = n.layer; art.fills = []; art.resize(size, size);
        const color = p.text && varFor(p.text, THEME);
        for (const vec of art.findAll(k => k.type === 'VECTOR')) {
          vec.name = 'vector';
          if (color) vec.strokes = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: rgbOf(color, comp) }, 'color', color)];
          vec.strokeWeight = BUILD.iconStroke[size] ?? 1.5;
          vec.constraints = { horizontal: 'SCALE', vertical: 'SCALE' };
        }
        if (p.text && !color) todo.push(`${where}: no Theme variable for ${p.text}`);
        if (p.opacity != null) art.opacity = p.opacity;
        return art;
      }
      if (!main) {
        todo.push(`${where}: icon ${n.icon?.name ?? '?'} is not on the Icons page — a placeholder frame stands in (icons-to-figma)`);
        const f = figma.createFrame(); f.name = n.layer; f.fills = []; f.resize(n.icon?.size || 16, n.icon?.size || 16); return f;
      }
      const inst = main.createInstance(); // on the page: its vectors can still be styled (they can't once nested)
      const size = n.icon.size || 16;
      inst.resize(size, size);
      const color = p.text && varFor(p.text, THEME);
      for (const vec of inst.findAll(k => k.type === 'VECTOR')) {
        if (color) vec.strokes = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: rgbOf(color, comp) }, 'color', color)];
        vec.strokeWeight = BUILD.iconStroke[size] ?? 1.5;
      }
      for (const side of ['width', 'height']) if (n.bind?.[side]) bindNum(inst, side, n.bind[side], where);
      if (p.text && !color) todo.push(`${where}: no Theme variable for ${p.text}`);
      inst.name = n.layer;
      if (p.opacity != null) inst.opacity = p.opacity;
      return inst;
    }
    const f = isRoot ? comp : figma.createFrame();
    if (!isRoot) f.name = n.layer;
    f.layoutMode = n.layout?.mode ?? 'VERTICAL';
    f.primaryAxisAlignItems = n.layout?.primary === 'BASELINE' ? 'MIN' : (n.layout?.primary ?? 'MIN');
    f.counterAxisAlignItems = n.layout?.counter ?? 'MIN';
    if (n.layout?.wrap && f.layoutMode === 'HORIZONTAL') f.layoutWrap = 'WRAP';
    f.fills = [];
    const fill = p.fill && paintOf(p.fill, comp, where); if (fill) f.fills = [fill];
    // a photo (<img>): an image fill, a 1×1 grey placeholder the designer replaces (code's photo isn't reachable from Figma)
    // a canvas drawn as a picture (Chart): its picture is uploaded onto this layer after the build (pnpm figma:images)
    if (typeof n.image === 'string') { f.fills = [...f.fills, { type: 'IMAGE', scaleMode: 'FIT', imageHash: placeholder().hash }]; pictures.push({ variant: n.image === '@variant' ? vname : n.image, id: f.id }); }
    else if (n.image) { f.fills = [...f.fills, { type: 'IMAGE', scaleMode: 'FILL', imageHash: placeholder().hash }]; todo.push(`${where}: a photo in code: drop one in the image fill`); }
    if (p.stroke) {
      const s = paintOf(p.stroke, comp, where);
      if (s) { f.strokes = [p.strokeHidden ? { ...s, visible: false } : s]; f.strokeAlign = 'INSIDE'; f.strokesIncludedInLayout = true; }
    }
    if (p.opacity != null) f.opacity = p.opacity;
    if (n.shadow) shadowed.push([f, n.shadow, where]);
    for (const [prop, b] of Object.entries(n.bind ?? {})) {
      if (prop === 'width' || prop === 'height') continue; // after sizing (a bound size is FIXED)
      if (prop === 'strokeWeight') { f.strokeWeight = b.value; if (b.figma) bindNum(f, prop, b, where); continue; }
      // a border on some sides only (List's rows: bottom): each side's weight, 0 where code has none
      if (/^stroke(Top|Right|Bottom|Left)Weight$/.test(prop)) { f[prop] = b.value; if (b.value && b.figma) bindNum(f, prop, b, where); continue; }
      f[prop === 'cornerRadius' ? 'cornerRadius' : prop] = b.value;
      bindNum(f, prop, b, where);
    }
    for (const c of n.children ?? []) {
      const k = makeNode(c, vname, false, comp);
      f.appendChild(k);
      if (c.kind === 'text') k.textAutoResize = c.sizing.h === 'FILL' ? 'HEIGHT' : 'WIDTH_AND_HEIGHT';
      if (c.absolute) {
        k.layoutPositioning = 'ABSOLUTE'; k.x = c.absolute.x; k.y = c.absolute.y; anchored.push([k, c.absolute]);
        // placed outside its parent in code too (a tooltip's bubble beside its trigger): marked, so the audit leaves it
        const a0 = c.absolute; if ([a0.x, a0.y, a0.right, a0.bottom].some(d => d != null && d < -0.5)) k.setSharedPluginData('helix', 'outside', 'code');
        // a floating frame hugs its content as code does (a close button's box), so it is anchored at its own size
        if (c.kind === 'frame' && c.layout) { if (c.sizing.h === 'HUG') k.layoutSizingHorizontal = 'HUG'; if (c.sizing.v === 'HUG') k.layoutSizingVertical = 'HUG'; }
      }
      else {
        // an icon is a fixed-size instance: no HUG (its master has no auto layout) and no FILL; another component's instance
        // keeps its own size unless code stretches it
        if (c.kind === 'instance') { if (c.sizing.h === 'FILL') k.layoutSizingHorizontal = 'FILL'; continue; }
        if (c.kind !== 'icon' && c.sizing.h !== 'FIXED') k.layoutSizingHorizontal = c.sizing.h;
        if (c.kind !== 'icon' && c.sizing.v !== 'FIXED') k.layoutSizingVertical = c.sizing.v;
      }
      if (c.kind === 'frame') sizeFrame(k, c, `${vname} › ${c.layer}`);
    }
    // a CSS color-mix(a X%, b): the frame is filled with b, and a `state-layer` of a at LAYER opacity X sits behind its
    // content (skill rule 2: a bound paint's opacity is lost) — stretched to the frame once the variant is sized
    if (p.stateLayer) {
      const r = figma.createRectangle();
      r.name = 'state-layer';
      const sl = paintOf(p.stateLayer.fill, comp, `${where} › state-layer`);
      r.fills = sl ? [sl] : [];
      r.opacity = p.stateLayer.opacity;
      f.insertChild(0, r);
      r.layoutPositioning = 'ABSOLUTE';
      r.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
      if (n.bind?.cornerRadius) { r.cornerRadius = n.bind.cornerRadius.value; bindNum(r, 'cornerRadius', n.bind.cornerRadius, `${where} › state-layer`); }
      stateLayers.push(r);
    }
    return f;
  };
  const stateLayers = [];
  const sizeFrame = (f, n, where) => {
    const w = n.bind?.width, h = n.bind?.height;
    if (n.sizing.h === 'FIXED' && w) { f.resize(w.value, f.height); if (!n.absolute && f.parent?.layoutMode && f.parent.layoutMode !== 'NONE') f.layoutSizingHorizontal = 'FIXED'; bindNum(f, 'width', w, where); }
    if (n.sizing.v === 'FIXED' && h) { f.resize(f.width, h.value); if (!n.absolute && f.parent?.layoutMode && f.parent.layoutMode !== 'NONE') f.layoutSizingVertical = 'FIXED'; bindNum(f, 'height', h, where); }
  };
  // absolute layers keep code's gap to their nearer side once the variant has its width (fullWidth: the chevron at the end)
  const anchored = [];
  const anchor = () => {
    for (const [k, a] of anchored.splice(0)) {
      const end = a.right != null && a.right < a.x, bottom = a.bottom != null && a.bottom < a.y;
      const centerV = a.bottom != null && Math.abs(a.bottom - a.y) <= 1;
      // inset 0 on both sides (NavItem's indicator, an overlay's scrim): as wide / tall as its parent, stretched with it
      const fillH = a.right != null && Math.abs(a.x) <= 0.5 && Math.abs(a.right) <= 0.5, fillV = a.bottom != null && Math.abs(a.y) <= 0.5 && Math.abs(a.bottom) <= 0.5;
      if (fillH || fillV) { k.resize(fillH ? k.parent.width : k.width, fillV ? k.parent.height : k.height); k.x = fillH ? 0 : k.x; k.y = fillV ? 0 : k.y; }
      if (fillH || fillV) { k.constraints = { horizontal: fillH ? 'STRETCH' : 'MIN', vertical: fillV ? 'STRETCH' : 'MIN' }; continue; }
      if (end) k.x = k.parent.width - a.right - k.width;
      if (bottom && !centerV) k.y = k.parent.height - a.bottom - k.height;
      k.constraints = { horizontal: end ? 'MAX' : 'MIN', vertical: centerV ? 'CENTER' : bottom ? 'MAX' : 'MIN' };
    }
  };
  // one grey pixel (PNG), the image every photo layer starts with
  let ph; const placeholder = () => ph ??= figma.createImage(figma.base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mO4c+fOfwAIIgNS6K4fvQAAAABJRU5ErkJggg=='));
  // elevation: a layer that casts code's shadow gets the Effect Style of that scale (shadow / l, tokens-to-figma Phase 8)
  const pictures = [];
  const shadowed = [];
  const effectStyles = await figma.getLocalEffectStylesAsync();
  const applyShadows = async () => {
    for (const [f, name, where] of shadowed.splice(0)) {
      const st = effectStyles.find(s => s.name.replace(/\s/g, '') === name.replace(/\s/g, ''));
      if (st) await f.setEffectStyleIdAsync(st.id); else todo.push(`${where}: no Effect Style ${name} (tokens-to-figma Phase 8)`);
    }
  };
  // a field's focus glow (code: box-shadow 0 0 0 Npx): the Effect Style whose one shadow has that spread (shadow / focus)
  const glowStyles = (await figma.getLocalEffectStylesAsync()).filter(s => s.effects.length === 1 && s.effects[0].type === 'DROP_SHADOW' && !s.effects[0].radius);
  const applyGlow = async (comp, vname, g) => {
    const find = (n) => n.name === g.layer ? n : ('children' in n && n.type !== 'INSTANCE' ? n.children.map(find).find(Boolean) : null);
    const node = g.layer === BUILD.rootLayer ? comp : find(comp);
    const style = glowStyles.find(s => s.effects[0].spread === g.spread);
    if (!node) { todo.push(`${vname}: no layer ${g.layer} to draw the focus glow on`); return; }
    if (!style) { todo.push(`${vname}: no Effect Style with one ${g.spread}px spread shadow (shadow / focus, tokens-to-figma) — no focus glow`); return; }
    await node.setEffectStyleIdAsync(style.id);
    node.clipsContent = true; // Figma only draws a shadow's spread on a clipping frame
    for (let a = node.parent; a && a !== comp.parent; a = a.parent) if ('clipsContent' in a) a.clipsContent = false;
  };
  const applyRing = (comp, vname) => {
    const find = (n) => n.name === ring ? n : ('children' in n && n.type !== 'INSTANCE' ? n.children.map(find).find(Boolean) : null);
    const node = ring === BUILD.rootLayer ? comp : find(comp);
    if (!node) { todo.push(`${vname}: no layer ${ring} to draw the focus ring on`); return; }
    const page0 = varFor('semantic.color.fill-page', THEME), focus = varFor('semantic.color.border-focus', THEME);
    if (!page0 || !focus) { todo.push(`${vname}: fill/page or border/focus missing — no focus ring`); return; }
    const shadow = (v, spread) => figma.variables.setBoundVariableForEffect({ type: 'DROP_SHADOW', color: { ...rgbOf(v, comp), a: 1 }, offset: { x: 0, y: 0 }, radius: 0, spread, visible: true, blendMode: 'NORMAL', showShadowBehindNode: false }, 'color', v);
    // its own shadow (an Effect Style) stays under the ring: Figma holds a style or a list, so the list takes both
    node.effects = [...(node.effects ?? []).filter(e => e.type !== 'DROP_SHADOW' || (e.spread || 0) <= 0 || e.radius > 0), shadow(page0, 2), shadow(focus, 4)];
    // a transparent control (ghost) needs a fill to cast the spread: fill/page reads the same (audit parity accepts it)
    if (!node.fills?.length) node.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: rgbOf(page0, comp) }, 'color', page0)];
    node.clipsContent = true; // Figma only draws a shadow's spread on a clipping frame
    for (let a = node.parent; a && a !== comp.parent; a = a.parent) if ('clipsContent' in a) a.clipsContent = false;
  };

  const part = BUILD.part;
  const ours = () => doc.children.filter(n => n.type === 'COMPONENT' && n.getSharedPluginData('helix', 'build') === BUILD.name);
  const comps = part ? ours() : [];
  const there = new Set(comps.map(c => c.name));
  for (const v of BUILD.variants) {
    if (there.has(v.name)) continue; // this part already ran
    const comp = figma.createComponent();
    comp.name = v.name;
    doc.appendChild(comp);
    makeNode(v.tree, v.name, true, comp);
    comp.clipsContent = false;
    const rs = v.tree.sizing;
    if (rs.h === 'FIXED' && v.tree.bind?.width) { comp.resize(v.tree.bind.width.value, comp.height); comp.layoutSizingHorizontal = 'FIXED'; bindNum(comp, 'width', v.tree.bind.width, v.name); }
    else if (rs.h === 'FIXED' && v.tree.fixedWidth) { comp.resize(v.tree.fixedWidth, comp.height); comp.layoutSizingHorizontal = 'FIXED'; }
    else comp.layoutSizingHorizontal = 'HUG';
    if (rs.v === 'FIXED' && v.tree.bind?.height) { comp.resize(comp.width, v.tree.bind.height.value); comp.layoutSizingVertical = 'FIXED'; bindNum(comp, 'height', v.tree.bind.height, v.name); }
    else comp.layoutSizingVertical = 'HUG';
    anchor();
    await applyShadows();
    if (v.ring) applyRing(comp, v.name); // after the shadow: a raised control (FAB) keeps its shadow under the ring
    if (v.glow) await applyGlow(comp, v.name, v.glow);
    for (const r of stateLayers.splice(0)) { r.resize(Math.max(1, r.parent.width), Math.max(1, r.parent.height)); r.x = 0; r.y = 0; }
    if (part) comp.setSharedPluginData('helix', 'build', BUILD.name);
    comps.push(comp);
  }
  for (const inst of exposed) inst.isExposedInstance = true; // its properties show on this component's own panel
  if (part && part.i < part.n) return { stop: true, part: `${part.i} of ${part.n}`, variants: `${comps.length} of ${part.total} drawn`, next: `run part ${part.i + 1}`, todo: [...new Set(todo)], ...(pictures.length ? { images: pictures } : {}) };
  if (part && comps.length !== part.total) return { error: `${comps.length} of ${part.total} variants are on the page: run the parts that are missing (1 to ${part.n - 1}) first, then this one again.` };
  if (part) { comps.sort((a, b) => (b.name === part.first) - (a.name === part.first)); for (const c of comps) c.setSharedPluginData('helix', 'build', ''); }
  // ── ONE combineAsVariants (calling it twice corrupts the set, with no repair API) ──
  // a component with no VARIANT axis (Modal) is one COMPONENT, not a set of one: its properties live on it
  const single = comps.length === 1 && comps[0].name === '';
  const set = single ? comps[0] : figma.combineAsVariants(comps, doc);
  set.name = BUILD.name;
  const members = single ? [set] : set.children;
  set.description = BUILD.setDescription ?? '';

  // ── BOOLEAN / TEXT / INSTANCE_SWAP, in order, each wired in every variant ──
  const findLayer = (n, name) => { if (n.name === name) return n; if (!('children' in n) || n.type === 'INSTANCE') return null; for (const c of n.children) { const f = findLayer(c, name); if (f) return f; } return null; };
  const refs = new Map(); // node → componentPropertyReferences, assigned once per node (a second assignment replaces the first)
  const props = [];
  for (const prop of BUILD.properties) {
    let def = prop.default;
    // prop.when: wired only in the variants that match (Combobox's field text: placeholder when empty, value when selected)
    const inScope = c => !prop.when || Object.entries(prop.when).every(([k, v]) => c.variantProperties?.[k] === v);
    if (prop.type === 'TEXT') def = prop.default ?? (members.filter(inScope).map(v => findLayer(v, prop.layer)).find(n => n?.type === 'TEXT')?.characters ?? prop.name); // the first variant that has the layer (errorMessage lives in invalid ones only)
    if (prop.type === 'INSTANCE_SWAP') {
      const first = members.map(c => findLayer(c, prop.layer)).find(n => n?.type === 'INSTANCE');
      const main = first && await first.getMainComponentAsync();
      if (!main) { todo.push(`INSTANCE_SWAP ${prop.name}: no icon instance named ${prop.layer} in any variant`); continue; }
      def = main.id;
    }
    const key = set.addComponentProperty(prop.name, prop.type, def);
    if (prop.type === 'INSTANCE_SWAP' && iconComps.length) set.editComponentProperty(key, { preferredValues: iconComps.map(c => ({ type: 'COMPONENT', key: c.key })) });
    const field = prop.type === 'TEXT' ? 'characters' : prop.type === 'BOOLEAN' ? 'visible' : 'mainComponent';
    let wired = 0;
    for (const c of members) {
      if (!inScope(c)) continue;
      const layer = findLayer(c, prop.layer);
      if (!layer || (prop.type === 'TEXT' && layer.type !== 'TEXT') || (prop.type === 'INSTANCE_SWAP' && layer.type !== 'INSTANCE')) continue;
      refs.set(layer, { ...(refs.get(layer) ?? {}), [field]: key }); wired++;
    }
    if (!wired) todo.push(`${prop.type} ${prop.name}: no layer ${prop.layer} in any variant — the property is there but toggles nothing (add the layer or remove the property)`);
    props.push({ name: prop.name, type: prop.type, layer: prop.layer, wired });
  }
  for (const [layer, r] of refs) layer.componentPropertyReferences = r;
  return { setId: set.id, pageId: page.id, docId: doc.id, variants: members.length, props, todo: [...new Set(todo)], ...(pictures.length ? { images: pictures } : {}) };
})();
if (built.error || built.stop) return built;
