/**
 * A small stand-in for Figma's Plugin API, for testing use_figma scripts in Node (scripts/figma/build.test.ts) — no Figma
 * file, no MCP call. It is strict where the real API is strict and an agent keeps tripping (the "Common API errors"
 * table in .ai/skills/components-to-figma.md): it throws, with Figma's own wording where we know it, when a script
 *   - writes text whose font isn't loaded                     - sets FILL on a child of a frame with no auto layout
 *   - sets HUG on a frame with no auto layout                 - makes a layer ABSOLUTE outside an auto layout
 *   - combines a component that was already combined          - adds a property to anything but a COMPONENT_SET
 *   - wires componentPropertyReferences outside a component   - uses the sync variables / pages APIs (dynamic-page)
 *   - assigns figma.currentPage                               - passes an INSTANCE_SWAP preferred value without a key
 *   - sets an instance property that isn't its component's    - adds, moves or removes a layer inside an instance
 *   - exposes an instance that isn't inside a component       - reads a page that wasn't loaded
 * Variables hold a light and a dark value, text styles their typography, and an instance is a real copy of its component, so
 * audit-component.js runs on it too. `components` puts other sets in the file (the IconButton that Calendar uses).
 * Everything else is plain bookkeeping: sizes, bindings, children. It doesn't render, so colors are only checked as bindings.
 */
type Any = any;
let nextId = 1;
const fontKey = (f: { family: string; style: string }) => `${f.family}/${f.style}`;

export function fakeFigma(opts: { variables: { name: string; collection: string; value: Any; dark?: Any }[]; textStyles: (string | { name: string; [k: string]: Any })[]; icons: string[]; pages?: string[]; components?: { name: string; axes: Record<string, string[]>; props: { name: string; type: string }[]; size?: { w: number; h: number } }[] }) {
  const loaded = new Set<string>();
  const combined = new WeakSet<object>();
  const collections = [...new Set(opts.variables.map(v => v.collection))].map(name => ({ id: `C:${name}`, name, modes: name === 'Theme' ? [{ name: 'light', modeId: 'light' }, { name: 'dark', modeId: 'dark' }] : [{ name: 'value', modeId: 'value' }] }));
  const variables = opts.variables.map((v, i) => ({ id: `VariableID:${i}`, name: v.name, variableCollectionId: `C:${v.collection}`, resolvedType: typeof v.value === 'number' ? 'FLOAT' : 'COLOR', resolveForConsumer: (n: Any) => { let dark = false; for (let p = n; p; p = p.parent) if (p._mode) { dark = p._mode === 'dark'; break; } return { value: dark ? v.dark ?? v.value : v.value }; } }));
  const styles: Any[] = opts.textStyles.map(x => (typeof x === 'string' ? { name: x } : x) as Any).map((x, i) => ({ ...x, id: `S:${i}`, fontName: { family: 'Inter', style: String(x.style ?? x.name.split(/\s*\/\s*/).at(-1)).replace(/^semibold$/i, 'Semi Bold').replace(/^./, (c: string) => c.toUpperCase()) } }));

  class N {
    id = `${nextId++}:1`; name = ''; children: N[] = []; parent: N | null = null; x = 0; y = 0; _w = 100; _h = 100;
    visible = true; opacity = 1; fills: Any[] = []; strokes: Any[] = []; effects: Any[] = []; boundVariables: Record<string, Any> = {};
    _layoutMode = 'NONE'; _refs: Any = undefined; clipsContent = true; rotation = 0; _data: Record<string, string> = {}; _mode?: string; _loaded = false; _exposed = false;
    constructor(public type: string) {}
    // width as Figma lays it out, enough for the audit's checks: FILL across a vertical auto layout takes the parent's
    // inner width, a hugging text its characters' (≈ 0.55 em each); anything else keeps what it was resized to
    get width(): number {
      const me = this as Any, p = this.parent as Any;
      if (me._busyW) return this._w; // FILL inside a HUG parent: Figma resolves it; here it keeps its own width
      me._busyW = true; try { return this.layoutWidth(); } finally { me._busyW = false; }
    }
    private layoutWidth(): number {
      const me = this as Any, p = this.parent as Any;
      if (me._sH === 'FILL' && p && p.layoutMode === 'VERTICAL') return p.width - (p.paddingLeft ?? 0) - (p.paddingRight ?? 0);
      if (this.type === 'TEXT' && (me._sH === 'HUG' || me.textAutoResize === 'WIDTH_AND_HEIGHT')) return Math.round(String(me._chars ?? '').length * (me.fontSize ?? 14) * 0.55 * 100) / 100;
      // a hugging auto layout: its children's widths, gaps and padding (absolute and hidden children left out)
      if (me._sH === 'HUG' && this.layoutMode !== 'NONE' && this.type !== 'TEXT') {
        const kids = this.children.filter(c => c.visible && (c as Any)._pos !== 'ABSOLUTE');
        const inner = this.layoutMode === 'HORIZONTAL' ? kids.reduce((t, c) => t + c.width, 0) + Math.max(0, kids.length - 1) * (me.itemSpacing ?? 0) : Math.max(0, ...kids.map(c => c.width));
        return inner + (me.paddingLeft ?? 0) + (me.paddingRight ?? 0);
      }
      return this._w;
    }
    set width(v: number) { this._w = v; }
    // the same for height: FILL across a horizontal auto layout, a text's one line, a hugging auto layout's children
    get height(): number {
      const me = this as Any;
      if (me._busyH) return this._h;
      me._busyH = true; try { return Math.max(this.layoutHeight(), me.minHeight ?? 0); } finally { me._busyH = false; }
    }
    private layoutHeight(): number {
      const me = this as Any, p = this.parent as Any;
      if (me._sV === 'FILL' && p && p.layoutMode === 'HORIZONTAL') return p.height - (p.paddingTop ?? 0) - (p.paddingBottom ?? 0);
      if (this.type === 'TEXT' && (me._sV === 'HUG' || me.textAutoResize === 'WIDTH_AND_HEIGHT' || me.textAutoResize === 'HEIGHT')) { const lh = me.lineHeight; return lh?.unit === 'PIXELS' && lh.value ? lh.value : Math.round((me.fontSize ?? 14) * 1.5); }
      if (me._sV === 'HUG' && this.layoutMode !== 'NONE' && this.type !== 'TEXT') {
        const kids = this.children.filter(c => c.visible && (c as Any)._pos !== 'ABSOLUTE');
        const inner = this.layoutMode === 'VERTICAL' ? kids.reduce((t, c) => t + c.height, 0) + Math.max(0, kids.length - 1) * (me.itemSpacing ?? 0) : Math.max(0, ...kids.map(c => c.height));
        return inner + (me.paddingTop ?? 0) + (me.paddingBottom ?? 0);
      }
      return this._h;
    }
    set height(v: number) { this._h = v; }
    get layoutMode() { return this._layoutMode; }
    set layoutMode(v: string) { this._layoutMode = v; }
    get absoluteTransform() { let x = this.x, y = this.y; for (let p = this.parent; p && p.type !== 'PAGE'; p = p.parent) { x += p.x; y += p.y; } return [[1, 0, x], [0, 1, y]]; }
    inInstance() { for (let p: N | null = this; p; p = p.parent) if (p.type === 'INSTANCE') return true; return false; }
    private editable(what: string) { if (this.inInstance()) throw new Error(`in ${what}: Cannot move node. New parent is an instance or is inside of an instance`); }
    getSharedPluginData(ns: string, k: string) { return this._data[`${ns}/${k}`] ?? ''; }
    setSharedPluginData(ns: string, k: string, v: string) { this._data[`${ns}/${k}`] = v; }
    setExplicitVariableModeForCollection(_c: Any, mode: string) { this._mode = mode; }
    set cornerRadius(v: number) { Object.assign(this, { topLeftRadius: v, topRightRadius: v, bottomLeftRadius: v, bottomRightRadius: v }); }
    get isExposedInstance() { return this._exposed; }
    set isExposedInstance(v: boolean) { let inComp = false; for (let p = this.parent; p; p = p.parent) if (p.type === 'COMPONENT') inComp = true; if (this.type !== 'INSTANCE' || !inComp) throw new Error('in set_isExposedInstance: only a primary instance inside a component can be exposed'); this._exposed = v; }
    get mainComponent() { return (this as Any).main ?? null; }
    /** an instance's copy of a layer: same values, its own children */
    copy(): N {
      const c: Any = Object.create(Object.getPrototypeOf(this));
      for (const k of Object.keys(this)) c[k] = (this as Any)[k];
      c.id = `${nextId++}:1`; c.parent = null; c.children = []; c._data = {}; c.boundVariables = { ...this.boundVariables }; c.fills = [...this.fills]; c.strokes = [...this.strokes];
      for (const k of this.children) { const x = k.copy(); x.parent = c; c.children.push(x); }
      return c;
    }
    setProperties(props: Record<string, Any>) {
      if (this.type !== 'INSTANCE') throw new Error('setProperties: not an instance');
      const main = (this as Any).main as Comp, owner = (main.parent?.type === 'COMPONENT_SET' ? main.parent : main) as Comp, defs = owner.componentPropertyDefinitions;
      for (const [k, v] of Object.entries(props)) {
        if (!defs[k]) throw new Error(`in setProperties: Could not find a component property with name: '${k}'`);
        const want = { BOOLEAN: 'boolean', TEXT: 'string', INSTANCE_SWAP: 'string', VARIANT: 'string' }[defs[k].type as string];
        if (typeof v !== want) throw new Error(`in setProperties: '${k}' is ${defs[k].type}, got ${typeof v}`);
        for (const n of this.findAll()) {
          const refs = n._refs ?? {};
          if (refs.visible === k) n.visible = v;
          if (refs.characters === k) (n as Any).characters = v;
        }
        ((this as Any)._props ??= {})[k] = v;
      }
    }
    appendChild(c: N) { this.editable('appendChild'); if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.push(c); }
    insertChild(i: number, c: N) { this.editable('insertChild'); if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.splice(i, 0, c); }
    appendChildAt(c: N) { this.appendChild(c); }
    remove() { if (this.parent?.inInstance()) throw new Error('in remove: Removing this node is not allowed'); if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
    resize(w: number, h: number) { this.width = w; this.height = h; }
    setBoundVariable(k: string, v: Any) { if (!v?.id) throw new Error(`setBoundVariable(${k}): not a variable`); this.boundVariables[k] = { type: 'VARIABLE_ALIAS', id: v.id }; }
    findAll(f: (n: N) => boolean = () => true): N[] { if (this.type === 'PAGE' && !this._loaded && this !== current) throw new Error(`Cannot access children of page "${this.name}" before it is loaded: call page.loadAsync()`); return this.children.flatMap(c => [...(f(c) ? [c] : []), ...c.findAll(f)]); }
    findOne(f: (n: N) => boolean): N | null { return this.findAll(f)[0] ?? null; }
    findChild(f: (n: N) => boolean) { return this.children.find(f) ?? null; }
    findAllWithCriteria({ types }: { types: string[] }) { return this.findAll(n => types.includes(n.type)); }
    async loadAsync() { this._loaded = true; }
    // auto-layout sizing: Figma's own rules
    set layoutSizingHorizontal(v: string) { this.sizing('H', v); }
    get layoutSizingHorizontal() { return (this as Any)._sH ?? 'FIXED'; }
    set layoutSizingVertical(v: string) { this.sizing('V', v); }
    get layoutSizingVertical() { return (this as Any)._sV ?? 'FIXED'; }
    private sizing(axis: 'H' | 'V', v: string) {
      if (v === 'FILL' && (!this.parent || this.parent.layoutMode === 'NONE' || this.parent.layoutMode === undefined)) throw new Error(`in set_layoutSizing${axis === 'H' ? 'Horizontal' : 'Vertical'}: FILL can only be set on children of auto-layout frames`);
      if (v === 'HUG' && this.type !== 'TEXT' && this.layoutMode === 'NONE') throw new Error(`in set_layoutSizing${axis === 'H' ? 'Horizontal' : 'Vertical'}: HUG can only be set on auto-layout frames and text nodes`);
      (this as Any)['_s' + axis] = v;
    }
    set layoutPositioning(v: string) { if (v === 'ABSOLUTE' && (!this.parent || this.parent.layoutMode === 'NONE')) throw new Error('in set_layoutPositioning: ABSOLUTE can only be set on children of auto-layout frames'); (this as Any)._pos = v; }
    get layoutPositioning() { return (this as Any)._pos ?? 'AUTO'; }
    set componentPropertyReferences(r: Any) {
      let inComp = false; for (let p: N | null = this.parent; p; p = p.parent) if (p.type === 'COMPONENT') inComp = true;
      if (!inComp) throw new Error('in set_componentPropertyReferences: Can only set component property references on a node inside a component');
      this._refs = r;
    }
    get componentPropertyReferences() { return this._refs; }
  }
  class Text extends N {
    _chars = ''; fontName = { family: 'Inter', style: 'Regular' }; _style = ''; textAutoResize = 'NONE'; textAlignHorizontal = 'LEFT';
    constructor() { super('TEXT'); }
    get characters() { return this._chars; }
    set characters(c: string) { if (!loaded.has(fontKey(this.fontName))) throw new Error(`in set_characters: Cannot write to node with unloaded font "${this.fontName.family} ${this.fontName.style}". Please call figma.loadFontAsync({ family: "${this.fontName.family}", style: "${this.fontName.style}" }) and await the returned promise first.`); this._chars = c; }
    get textStyleId() { return this._style; }
    set textStyleId(id: string) { const s = styles.find(x => x.id === id); if (!s) throw new Error('textStyleId: no such style'); if (this._chars && !loaded.has(fontKey(s.fontName))) throw new Error(`in set_textStyleId: Cannot write to node with unloaded font "${s.fontName.family} ${s.fontName.style}"`); this._style = id; this.fontName = s.fontName; }
    get style_() { return styles.find(x => x.id === this._style); }
    _size?: number; _lh?: { unit: string; value: number };
    get fontSize() { return this.style_?.fontSize ?? this._size; }
    set fontSize(v: number) { if (!loaded.has(fontKey(this.fontName))) throw new Error('in set_fontSize: unloaded font'); this._size = v; }
    get lineHeight() { return this.style_ ? { unit: 'PIXELS', value: this.style_?.lineHeight } : this._lh ?? { unit: 'AUTO' }; }
    set lineHeight(v: { unit: string; value: number }) { this._lh = v; }
    get fontWeight() { return this.style_?.fontWeight; }
    async setTextStyleIdAsync(id: string) { this.textStyleId = id; }
  }
  class Comp extends N {
    key = `key-${nextId}`; defs: Record<string, Any> = {};
    constructor(type = 'COMPONENT') { super(type); }
    createInstance() { const i: Any = new N('INSTANCE'), c: Any = this.copy(); for (const k of Object.keys(c)) if (!['type', 'id', 'parent', 'key', 'defs'].includes(k)) i[k] = c[k]; for (const k of i.children) k.parent = i; i.main = this; current.appendChild(i); return i as N; }
    get variantProperties() { return this.parent?.type === 'COMPONENT_SET' ? Object.fromEntries(this.name.split(', ').map(s => s.split('='))) : null; }
    get componentPropertyDefinitions() {
      if (this.parent?.type === 'COMPONENT_SET') throw new Error('in get_componentPropertyDefinitions: Can only get component property definitions of a component set or non-variant component');
      if (this.type !== 'COMPONENT_SET') return { ...this.defs };
      const variants: Record<string, Any> = {};
      for (const c of this.children as Comp[]) for (const [k, v] of Object.entries(c.variantProperties ?? {})) (variants[k] ??= { type: 'VARIANT', variantOptions: [] }).variantOptions.includes(v) || variants[k].variantOptions.push(v);
      return { ...this.defs, ...variants };
    }
    get defaultVariant() { return this.children[0]; }
    addComponentProperty(name: string, type: string, def: Any) {
      if (this.type !== 'COMPONENT_SET' && (this.type !== 'COMPONENT' || this.parent?.type === 'COMPONENT_SET')) throw new Error('in addComponentProperty: Can only add component properties to a component set or a component that is not a variant');
      if (type === 'INSTANCE_SWAP' && typeof def !== 'string') throw new Error('in addComponentProperty: INSTANCE_SWAP default must be a component id');
      const key = `${name}#${nextId++}:0`; this.defs[key] = { type, defaultValue: def }; return key;
    }
    editComponentProperty(key: string, v: Any) { if (!this.defs[key]) throw new Error(`editComponentProperty: no property ${key}`); for (const p of v.preferredValues ?? []) if (!p.key) throw new Error('preferredValues need each component\'s key'); Object.assign(this.defs[key], v); return key; }
  }
  const effectStyles: Any[] = [{ id: 'S:focus,', name: 'shadow / focus', effects: [{ type: 'DROP_SHADOW', color: { r: 0.15, g: 0.39, b: 0.92, a: 0.25 }, offset: { x: 0, y: 0 }, radius: 0, spread: 3, visible: true }] },
    // the elevation scale tokens-to-figma makes (Phase 8): one drop shadow each
    ...['xs', 's', 'm', 'l', 'xl'].map((k, i) => ({ id: `S:shadow-${k}`, name: `shadow / ${k}`, effects: [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.1 }, offset: { x: 0, y: i + 1 }, radius: 2 * (i + 1), spread: 0, visible: true }] }))];
  const root = new N('DOCUMENT');
  let current: N = new N('PAGE');
  for (const name of opts.pages ?? ['Cover', '-', '✨ Icons', '-', 'Button', 'Tooltip']) { const p = new N('PAGE'); p.name = name; root.appendChild(p); }
  const icons = root.children.find(p => /\bIcons$/.test(p.name))!;
  for (const name of opts.icons) { const c = new Comp(); c.name = name; const vec = new N('VECTOR'); vec.name = 'Vector'; c.appendChild(vec); icons.appendChild(c); }
  current = root.children[0]!;
  // other sets already in the file: one variant per combination, a text / icon layer wired to each property
  for (const c of opts.components ?? []) {
    let page = root.children.find(p => p.name === c.name);
    if (!page) { page = new N('PAGE'); page.name = c.name; root.appendChild(page); }
    const set = new Comp('COMPONENT_SET'); set.name = c.name; page.appendChild(set);
    const combos = Object.entries(c.axes).reduce<string[][]>((acc, [k, vs]) => acc.flatMap(a => vs.map(v => [...a, `${k}=${v}`])), [[]]);
    for (const combo of combos) { const v = new Comp(); v.name = combo.join(', '); v.layoutMode = 'HORIZONTAL'; if (c.size) v.resize(c.size.w, c.size.h); set.appendChild(v); combined.add(v); }
    for (const p of c.props) {
      const key = set.addComponentProperty(p.name, p.type, p.type === 'BOOLEAN' ? false : p.type === 'TEXT' ? 'Label' : icons.children[0]?.id ?? 'none');
      for (const v of set.children) {
        let n = v.children.find(x => x.name === p.name.replace(/\.$/, ''));
        if (!n) { n = p.type === 'TEXT' ? new Text() : new N('FRAME'); n.name = p.name.replace(/\.$/, ''); v.appendChild(n); }
        n._refs = { ...(n._refs ?? {}), [p.type === 'TEXT' ? 'characters' : p.type === 'BOOLEAN' ? 'visible' : 'mainComponent']: key };
      }
    }
  }
  const autoLayout = (dir: string, o?: Any) => { const f = new N('FRAME'); f.layoutMode = dir; if (o?.name) f.name = o.name; return f; };
  const figma: Any = {
    root,
    get currentPage() { return current; },
    set currentPage(_p: Any) { throw new Error('Setting figma.currentPage is not supported with documentAccess: dynamic-page. Use figma.setCurrentPageAsync instead.'); },
    async setCurrentPageAsync(p: N) { current = p; p._loaded = true; },
    createPage() { const p = new N('PAGE'); root.appendChild(p); return p; },
    createFrame() { const f = new N('FRAME'); current.appendChild(f); f.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; return f; },
    // like Figma: a frame sized from the svg's width/height, one VECTOR per path
    createNodeFromSvg(svg: string) {
      const f = new N('FRAME'); current.appendChild(f);
      const w = Number(/width="([\d.]+)"/.exec(svg)?.[1] ?? 24), h = Number(/height="([\d.]+)"/.exec(svg)?.[1] ?? 24);
      f.resize(w, h);
      for (const _ of svg.match(/<path /g) ?? []) { const v = new N('VECTOR'); v.name = 'Vector'; f.appendChild(v); }
      return f;
    },
    createAutoLayout(dir: string, o?: Any) { const f = autoLayout(dir, o); current.appendChild(f); return f; },
    createComponent() { const c = new Comp(); current.appendChild(c); return c; },
    createText() { const t = new Text(); current.appendChild(t); return t; },
    createRectangle() { const r = new N('RECTANGLE'); current.appendChild(r); r.fills = [{ type: 'SOLID', color: { r: 0.85, g: 0.85, b: 0.85 } }]; (r as Any).constraints = { horizontal: 'MIN', vertical: 'MIN' }; return r; },
    combineAsVariants(nodes: Comp[], parent: N) {
      for (const n of nodes) { if (combined.has(n)) throw new Error('combineAsVariants: a component was already combined — the set would be corrupted ("Component set for node has existing errors")'); if (n.type !== 'COMPONENT') throw new Error('combineAsVariants: only COMPONENT nodes'); combined.add(n); }
      const set = new Comp('COMPONENT_SET'); parent.appendChild(set); for (const n of nodes) set.appendChild(n); return set;
    },
    async loadFontAsync(f: { family: string; style: string }) { loaded.add(fontKey(f)); },
    async getLocalTextStylesAsync() { return styles; },
    async getLocalEffectStylesAsync() { return effectStyles; },
    base64Decode(b64: string) { return Uint8Array.from(Buffer.from(b64, 'base64')); },
    createImage(bytes: Uint8Array) { if (!(bytes instanceof Uint8Array) || !bytes.length) throw new Error('in createImage: Expected a Uint8Array'); return { hash: `img${bytes.length}` }; },
    async getStyleByIdAsync(id: string) { return styles.find(s => s.id === id) ?? null; },
    getLocalTextStyles() { throw new Error('getLocalTextStyles is not supported with documentAccess: dynamic-page — use getLocalTextStylesAsync'); },
    async getNodeByIdAsync(id: string) { const all = (n: N): N[] => [n, ...n.children.flatMap(all)]; return all(root).find(n => n.id === id) ?? null; },
    variables: {
      async getLocalVariablesAsync() { return variables; },
      async getLocalVariableCollectionsAsync() { return collections; },
      async getVariableByIdAsync(id: string) { return variables.find(v => v.id === id) ?? null; },
      getLocalVariables() { throw new Error('getLocalVariables is not supported with documentAccess: dynamic-page — use getLocalVariablesAsync'); },
      setBoundVariableForPaint(p: Any, field: string, v: Any) { if (!v?.id) throw new Error('setBoundVariableForPaint: not a variable'); return { ...p, boundVariables: { [field]: { type: 'VARIABLE_ALIAS', id: v.id } } }; },
      setBoundVariableForEffect(e: Any, field: string, v: Any) { if (!v?.id) throw new Error('setBoundVariableForEffect: not a variable'); return { ...e, boundVariables: { [field]: { type: 'VARIABLE_ALIAS', id: v.id } } }; },
    },
  };
  // instances answer getMainComponentAsync; text nodes and frames of the GRID table need a couple of fields
  (N.prototype as Any).getMainComponentAsync = async function (this: Any) { return this.main ?? null; };
  // an Effect Style sets the node's effects, as in Figma (tokens-to-figma's shadow / focus: the field's focus glow)
  (N.prototype as Any).setEffectStyleIdAsync = async function (this: Any, id: string) { const s = effectStyles.find(x => x.id === id); if (!s) throw new Error('setEffectStyleIdAsync: no such style'); this.effectStyleId = id; this.effects = s.effects.map((e: Any) => ({ ...e })); };
  Object.defineProperty(N.prototype, 'gridRowSizes', { get() { return (this._rows ??= Array.from({ length: this.gridRowCount ?? 0 }, () => ({}))); } });
  Object.defineProperty(N.prototype, 'gridColumnSizes', { get() { return (this._cols ??= Array.from({ length: this.gridColumnCount ?? 0 }, () => ({}))); } });
  return figma;
}

/** Run a use_figma script (top-level await and return) against a fake. */
export async function runScript(script: string, figma: Any) {
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  return new AsyncFunction('figma', script)(figma);
}
