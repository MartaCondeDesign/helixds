/**
 * A small stand-in for Figma's Plugin API, for testing use_figma scripts in Node (scripts/figma/build.test.ts) — no Figma
 * file, no MCP call. It is strict where the real API is strict and an agent keeps tripping (the "Common API errors"
 * table in .ai/skills/components-to-figma.md): it throws, with Figma's own wording where we know it, when a script
 *   - writes text whose font isn't loaded                     - sets FILL on a child of a frame with no auto layout
 *   - sets HUG on a frame with no auto layout                 - makes a layer ABSOLUTE outside an auto layout
 *   - combines a component that was already combined          - adds a property to anything but a COMPONENT_SET
 *   - wires componentPropertyReferences outside a component   - uses the sync variables / pages APIs (dynamic-page)
 *   - assigns figma.currentPage                               - passes an INSTANCE_SWAP preferred value without a key
 * Everything else is plain bookkeeping: sizes, bindings, children. It doesn't render, so colors are only checked as bindings.
 */
type Any = any;
let nextId = 1;
const fontKey = (f: { family: string; style: string }) => `${f.family}/${f.style}`;

export function fakeFigma(opts: { variables: { name: string; collection: string; value: Any }[]; textStyles: string[]; icons: string[]; pages?: string[] }) {
  const loaded = new Set<string>();
  const combined = new WeakSet<object>();
  const collections = [...new Set(opts.variables.map(v => v.collection))].map(name => ({ id: `C:${name}`, name }));
  const variables = opts.variables.map((v, i) => ({ id: `VariableID:${i}`, name: v.name, variableCollectionId: `C:${v.collection}`, resolvedType: typeof v.value === 'number' ? 'FLOAT' : 'COLOR', resolveForConsumer: () => ({ value: v.value }) }));
  const styles = opts.textStyles.map((name, i) => ({ id: `S:${i}`, name, fontName: { family: 'Inter', style: name.split(' / ').at(-1)!.replace('Semibold', 'Semi Bold') } }));

  class N {
    id = `${nextId++}:1`; name = ''; children: N[] = []; parent: N | null = null; x = 0; y = 0; width = 100; height = 100;
    visible = true; opacity = 1; fills: Any[] = []; strokes: Any[] = []; effects: Any[] = []; boundVariables: Record<string, Any> = {};
    _layoutMode = 'NONE'; _refs: Any = undefined; clipsContent = true; rotation = 0;
    constructor(public type: string) {}
    get layoutMode() { return this._layoutMode; }
    set layoutMode(v: string) { this._layoutMode = v; }
    get absoluteTransform() { let x = this.x, y = this.y; for (let p = this.parent; p && p.type !== 'PAGE'; p = p.parent) { x += p.x; y += p.y; } return [[1, 0, x], [0, 1, y]]; }
    appendChild(c: N) { if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.push(c); }
    insertChild(i: number, c: N) { if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.splice(i, 0, c); }
    appendChildAt(c: N) { this.appendChild(c); }
    remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
    resize(w: number, h: number) { this.width = w; this.height = h; }
    setBoundVariable(k: string, v: Any) { if (!v?.id) throw new Error(`setBoundVariable(${k}): not a variable`); this.boundVariables[k] = { type: 'VARIABLE_ALIAS', id: v.id }; }
    findAll(f: (n: N) => boolean = () => true): N[] { return this.children.flatMap(c => [...(f(c) ? [c] : []), ...c.findAll(f)]); }
    findOne(f: (n: N) => boolean): N | null { return this.findAll(f)[0] ?? null; }
    findChild(f: (n: N) => boolean) { return this.children.find(f) ?? null; }
    findAllWithCriteria({ types }: { types: string[] }) { return this.findAll(n => types.includes(n.type)); }
    async loadAsync() {}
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
    async setTextStyleIdAsync(id: string) { this.textStyleId = id; }
  }
  class Comp extends N {
    key = `key-${nextId}`; defs: Record<string, Any> = {};
    constructor(type = 'COMPONENT') { super(type); }
    createInstance() { const i = new N('INSTANCE'); (i as Any).main = this; i.name = this.name; for (const c of this.children) { const v = new N(c.type); v.name = c.name; i.appendChild(v); } current.appendChild(i); return i; }
    get variantProperties() { return this.parent?.type === 'COMPONENT_SET' ? Object.fromEntries(this.name.split(', ').map(s => s.split('='))) : null; }
    get componentPropertyDefinitions() {
      if (this.type !== 'COMPONENT_SET') throw new Error('componentPropertyDefinitions: only on a COMPONENT_SET');
      const variants: Record<string, Any> = {};
      for (const c of this.children as Comp[]) for (const [k, v] of Object.entries(c.variantProperties ?? {})) (variants[k] ??= { type: 'VARIANT', variantOptions: [] }).variantOptions.includes(v) || variants[k].variantOptions.push(v);
      return { ...this.defs, ...variants };
    }
    get defaultVariant() { return this.children[0]; }
    addComponentProperty(name: string, type: string, def: Any) {
      if (this.type !== 'COMPONENT_SET') throw new Error('in addComponentProperty: Can only add component properties to a component set or a component that is not a variant');
      if (type === 'INSTANCE_SWAP' && typeof def !== 'string') throw new Error('in addComponentProperty: INSTANCE_SWAP default must be a component id');
      const key = `${name}#${nextId++}:0`; this.defs[key] = { type, defaultValue: def }; return key;
    }
    editComponentProperty(key: string, v: Any) { if (!this.defs[key]) throw new Error(`editComponentProperty: no property ${key}`); for (const p of v.preferredValues ?? []) if (!p.key) throw new Error('preferredValues need each component\'s key'); Object.assign(this.defs[key], v); return key; }
  }
  const root = new N('DOCUMENT');
  for (const name of opts.pages ?? ['Cover', '-', 'Icons', '-', 'Button', 'Tooltip']) { const p = new N('PAGE'); p.name = name; root.appendChild(p); }
  const icons = root.children.find(p => p.name === 'Icons')!;
  for (const name of opts.icons) { const c = new Comp(); c.name = name; const vec = new N('VECTOR'); vec.name = 'Vector'; c.appendChild(vec); icons.appendChild(c); }
  let current = root.children[0]!;
  const autoLayout = (dir: string, o?: Any) => { const f = new N('FRAME'); f.layoutMode = dir; if (o?.name) f.name = o.name; return f; };
  const figma: Any = {
    root,
    get currentPage() { return current; },
    set currentPage(_p: Any) { throw new Error('Setting figma.currentPage is not supported with documentAccess: dynamic-page. Use figma.setCurrentPageAsync instead.'); },
    async setCurrentPageAsync(p: N) { current = p; },
    createPage() { const p = new N('PAGE'); root.appendChild(p); return p; },
    createFrame() { const f = new N('FRAME'); current.appendChild(f); f.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; return f; },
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
    getLocalTextStyles() { throw new Error('getLocalTextStyles is not supported with documentAccess: dynamic-page — use getLocalTextStylesAsync'); },
    async getNodeByIdAsync(id: string) { return [root, ...root.findAll()].find(n => n.id === id) ?? null; },
    variables: {
      async getLocalVariablesAsync() { return variables; },
      async getLocalVariableCollectionsAsync() { return collections; },
      getLocalVariables() { throw new Error('getLocalVariables is not supported with documentAccess: dynamic-page — use getLocalVariablesAsync'); },
      setBoundVariableForPaint(p: Any, field: string, v: Any) { if (!v?.id) throw new Error('setBoundVariableForPaint: not a variable'); return { ...p, boundVariables: { [field]: { type: 'VARIABLE_ALIAS', id: v.id } } }; },
      setBoundVariableForEffect(e: Any, field: string, v: Any) { if (!v?.id) throw new Error('setBoundVariableForEffect: not a variable'); return { ...e, boundVariables: { [field]: { type: 'VARIABLE_ALIAS', id: v.id } } }; },
    },
  };
  // instances answer getMainComponentAsync; text nodes and frames of the GRID table need a couple of fields
  (N.prototype as Any).getMainComponentAsync = async function (this: Any) { return this.main ?? null; };
  Object.defineProperty(N.prototype, 'gridRowSizes', { get() { return (this._rows ??= Array.from({ length: this.gridRowCount ?? 0 }, () => ({}))); } });
  Object.defineProperty(N.prototype, 'gridColumnSizes', { get() { return (this._cols ??= Array.from({ length: this.gridColumnCount ?? 0 }, () => ({}))); } });
  return figma;
}

/** Run a use_figma script (top-level await and return) against a fake. */
export async function runScript(script: string, figma: Any) {
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  return new AsyncFunction('figma', script)(figma);
}
