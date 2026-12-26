/**
 * `pnpm figma:blueprint <Name>` — the structure of a component as Figma has to draw it, read from code (Storybook running).
 * The input of `pnpm figma:build <Name>` (scripts/figma/build.ts), which turns it into ONE use_figma script that builds the
 * whole COMPONENT_SET — instead of the 20 to 150 hand-written calls a build took before (AI Speed, 2026-12-16).
 *
 * It visits the same variants × states as `pnpm figma:expected` (the same SPECS, scripts/figma/expected-styles.ts) and, for
 * each one, walks the rendered DOM from the component's root down:
 *   - a `data-helix-part` element is a layer named like the part (the anatomy rule): a FRAME with its auto layout (flex
 *     direction, alignment, wrap, absolute children), a TEXT when it only holds text, an icon when it only holds an svg
 *   - an element with no part is not a layer: its children are hoisted (and a warning lists it when it draws a box)
 *   - text inside a part that also holds other parts becomes a TEXT named `{part}-text`
 *   - another Helix component (Calendar's IconButtons, Alert's action) is an `instance` of its own Figma set, with the props
 *     code gives it — read from React itself (the fiber behind the element), so they're the real ones. A component that only
 *     wraps content (its children are elements: Popover) can't be an instance with that content: it's walked and reported
 *   - a table row is a HORIZONTAL layer named `{grid}-row` and a cell a frame holding its text; the empty cells before the first
 *     and after the last filled one aren't layers (no spacer nodes): the row keeps its width and aligns to the filled side
 * Per variant (light, first state): every padding, gap, radius, border width, fixed width/height with the Figma variable its
 * token resolves to (scripts/figma/token-chain.ts — the same rule the audit checks), each text's Text Style, each icon's size.
 * Per variant × state, light AND dark: every layer's computed fill, stroke, text color and opacity — build.ts matches each
 * light/dark pair to a Theme variable.
 * Writes .ai/figma-blueprint/{Name}.json (generated — never hand-edit; re-run it after a code change).
 */
import fs from 'fs';
import path from 'path';
import { chromium, type CDPSession, type Page } from 'playwright';
import { FIXED_TODAY, SPECS, declaredVar, fixToday, openStory, toHex, visits, type Spec } from './expected-styles.ts';
import { figmaTarget, tokenChain } from './token-chain.ts';

export type Bound = { value: number; figma: string | null; token: string | null };
export type BpNode = {
  layer: string;
  kind: 'frame' | 'text' | 'icon' | 'instance';
  id: string;                         // data-figma-bp of the element measured for this layer
  text?: string;
  icon?: { name: string | null; size: number; svg?: string }; // svg: a drawing that isn't a Tabler icon (Spinner), drawn from its paths
  of?: { component: string; props: Record<string, string | number | boolean> }; // kind instance: which component, with which code props (an icon prop: its name)
  flags?: ('checked' | 'selected' | 'disabled')[]; // its ARIA state in code: a list's rows become item instances with that variant (pnpm figma:build)
  layout?: { mode: 'HORIZONTAL' | 'VERTICAL'; primary: string; counter: string; wrap: boolean };
  sizing: { h: 'HUG' | 'FILL' | 'FIXED'; v: 'HUG' | 'FILL' | 'FIXED' };
  size: { w: number; h: number };
  absolute?: { x: number; y: number; right?: number; bottom?: number };
  textAlign?: 'LEFT' | 'CENTER' | 'RIGHT';
  bind?: Record<string, Bound>;       // paddingTop… itemSpacing, cornerRadius, strokeWeight, width, height
  textStyle?: string | null;          // the Text Style's Figma name (textStyle/caption/semibold)
  image?: boolean;                    // an <img>: an image fill (a placeholder until a designer drops the photo in)
  shadow?: string;                    // the Effect Style its elevation comes from (shadow / l), from code's box-shadow token
  font?: { size: number; lineHeight: number; weight: number; family: string }; // a text with no Text Style: code's own typography, drawn as is
  vars?: { fill?: string; stroke?: string; text?: string }; // the token each color comes from (first state, light) — build.ts prefers it
  children: BpNode[];
};
export type Paint = { fill?: string; stroke?: string; text?: string; opacity?: number; ring?: string;
  /** the fill is a CSS `color-mix(in srgb, var(--a) pct%, var(--b))`: Figma draws `b` with a state-layer of `a` at pct */
  mix?: { a: string; pct: number; b: string } };
export type Blueprint = {
  $comment: string;
  name: string;
  states: string[];
  propertyWhen?: Record<string, Record<string, string>>; // spec.propertyWhen: a TEXT property wired in some variants only
  shown?: Record<string, string>;      // the text args the blueprint renders optional parts with: a property's layer is the one showing it
  layerFor?: Record<string, string>;   // spec.layerFor: the layer a Figma property toggles when it isn't named after the prop
  ring: string;                        // the layer that draws the focus ring (spec.focusTarget ?? spec.target)
  trees: Record<string, BpNode>;      // by variant key without state (`variant=primary, size=m`)
  colors: Record<string, { light: Record<string, Paint>; dark: Record<string, Paint> }>; // by variant name with state
  warnings: string[];
};

type Skel = Omit<BpNode, 'bind' | 'textStyle' | 'children' | 'sizing'> & { children: Skel[]; intrinsicHeight?: boolean; rowWidth?: number; css: Record<string, string>; parentMode?: string; grow: number; selfAlign: string };

/** Marks every element that becomes a layer with data-figma-bp and returns the tree (runs in the page). */
async function skeleton(page: Page, rootSel: string, components: string[]) {
  return page.evaluate(({ rootSel, components }) => {
    document.querySelectorAll('[data-figma-bp]').forEach(e => e.removeAttribute('data-figma-bp'));
    const root = document.querySelector(rootSel);
    if (!root) return null;
    const warnings: string[] = [];
    const used = new Map<string, number>();
    let n = 0;
    const unique = (base: string) => { const k = (used.get(base) ?? 0) + 1; used.set(base, k); return k > 1 ? `${base} ${k}` : base; };
    const shown = (el: Element) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.display === 'contents' && !el.children.length) return false;
      // an invisible form input (Select's, Combobox's select-native: opacity 0, there for form submit) draws nothing
      if (cs.opacity === '0') return false;
      for (let a: Element | null = el; a && a !== root.parentElement; a = a.parentElement) { const r = a.getBoundingClientRect(); if (r.width <= 1 && r.height <= 1) return false; }
      return true;
    };
    const boxy = (cs: CSSStyleDeclaration) => ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth'].some(k => parseFloat((cs as any)[k]) > 0) || !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
    const iconName = (svg: Element) => {
      const c = [...svg.classList].find(x => x.startsWith('tabler-icon-'));
      return c ? 'Icon' + c.slice(12).split('-').map(s => s[0]!.toUpperCase() + s.slice(1)).join('') : null;
    };
    // a drawing that isn't a Tabler icon (Spinner's rays): its paths, on its own viewBox, for figma.createNodeFromSvg
    const drawingOf = (svg: Element) => {
      if (iconName(svg)) return undefined;
      const paths = [...svg.querySelectorAll('path')].map(p => `<path d="${p.getAttribute('d')}"/>`).join('');
      const r = svg.getBoundingClientRect();
      return paths ? `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(r.width)}" height="${Math.round(r.height)}" viewBox="${svg.getAttribute('viewBox') ?? '0 0 24 24'}" fill="none" stroke="#000" stroke-linecap="${svg.getAttribute('stroke-linecap') ?? 'round'}" stroke-linejoin="${svg.getAttribute('stroke-linejoin') ?? 'round'}">${paths}</svg>` : undefined;
    };
    // its own size, not its box on screen: a turned icon (the FAB's plus at 45° when open) has a wider box than it is
    const iconOf = (svg: Element) => { const w = parseFloat(getComputedStyle(svg).width); return { name: iconName(svg), size: Math.round(w > 0 ? w : svg.getBoundingClientRect().width), svg: drawingOf(svg) }; };
    const ALIGN: Record<string, string> = { center: 'CENTER', 'flex-end': 'MAX', end: 'MAX', right: 'MAX', 'space-between': 'SPACE_BETWEEN', baseline: 'BASELINE' };
    const modeOf = (el: Element, cs: CSSStyleDeclaration) => {
      if (/flex/.test(cs.display)) return cs.flexDirection.startsWith('column') ? 'VERTICAL' : 'HORIZONTAL';
      if (/grid/.test(cs.display)) return cs.gridAutoFlow.startsWith('column') ? 'HORIZONTAL' : 'VERTICAL';
      const kids = [...el.children].filter(shown);
      return kids.length && kids.every(k => /^inline/.test(getComputedStyle(k).display)) ? 'HORIZONTAL' : 'VERTICAL';
    };
    // the Helix component that rendered `el` as its root: the outermost one between el and the element around it
    const componentOf = (el: Element) => {
      const key = Object.keys(el).find(k => k.startsWith('__reactFiber$'));
      let found: { component: string; raw: Record<string, any> } | null = null;
      for (let f = key ? (el as any)[key].return : null; f && typeof f.type !== 'string'; f = f.return) {
        const name = f.type?.displayName ?? f.type?.render?.displayName ?? f.type?.name;
        if (components.includes(name)) found = { component: name, raw: f.memoizedProps ?? {} };
      }
      if (!found) return null;
      const kids = [found.raw.children].flat().filter(k => k != null && typeof k !== 'boolean');
      const props: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(found.raw)) {
        if (k === 'children') { if (kids.length && kids.every(x => typeof x !== 'object')) props.children = kids.join(''); }
        else if (/^(string|number|boolean)$/.test(typeof v)) props[k] = v;
        else if (v && /^icon/i.test(k) && typeof (v.displayName ?? v.render?.displayName) === 'string') props[k] = 'Icon' + (v.displayName ?? v.render.displayName).replace(/^Icon/, '');
      }
      return { component: found.component, props, container: kids.some(x => typeof x === 'object') };
    };
    const drawn = (t: string, el: Element) => { const c = getComputedStyle(el).textTransform; return c === 'uppercase' ? t.toUpperCase() : c === 'lowercase' ? t.toLowerCase() : t; };
    const node = (el: Element, layer: string, kind: BpNode['kind'], parent: Element | null): any => {
      const id = String(n++);
      el.setAttribute('data-figma-bp', id);
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(), pr = parent?.getBoundingClientRect();
      // checked on every layer, table cells included (Calendar's dot under today)
      for (const pe of ['::before', '::after']) { const ps = getComputedStyle(el, pe); if (!/^(none|normal)$/.test(ps.content) && parseFloat(ps.width) > 0 && parseFloat(ps.height) > 0 && (ps.content !== '""' || parseFloat(ps.borderTopWidth) > 0 || ps.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(ps.backgroundColor))) warnings.push(`${layer}${pe} draws something in CSS: it isn't a layer, add it by hand`); }
      // a turned layer (transform: rotate) is drawn at its own size, not its wider box on screen
      const turned = cs.transform !== 'none' && /^matrix\((?!1, 0, 0, 1,)/.test(cs.transform) && parseFloat(cs.width) > 0;
      const size = turned ? { w: parseFloat(cs.width), h: parseFloat(cs.height) } : { w: r.width, h: r.height };
      const out: any = { layer: unique(layer), kind, id, size: { w: Math.round(size.w * 100) / 100, h: Math.round(size.h * 100) / 100 }, children: [],
        grow: parseFloat(cs.flexGrow) || 0, selfAlign: cs.alignSelf, css: { display: cs.display, width: cs.width, textAlign: cs.textAlign } };
      if (el.tagName === 'IMG') out.image = true; // a photo: drawn as an image fill, not an empty frame
      // its gaps to all four sides: Figma anchors it to the nearer side (a chevron at the end stays at the end when the field is wider)
      if (parent && /absolute|fixed/.test(cs.position)) out.absolute = { x: Math.round(r.x - pr!.x), y: Math.round(r.y - pr!.y), right: Math.round(pr!.right - r.right), bottom: Math.round(pr!.bottom - r.bottom) };
      if (kind === 'frame') out.layout = { mode: modeOf(el, cs), primary: ALIGN[cs.justifyContent] ?? 'MIN', counter: ALIGN[cs.alignItems] ?? 'MIN', wrap: cs.flexWrap === 'wrap', stretch: /normal|stretch/.test(cs.alignItems) };
      // a row's state as code marks it (aria-checked, aria-selected, disabled): which variant of the item it is
      const flags = (['checked', 'selected', 'disabled'] as const).filter(f => el.getAttribute(`aria-${f}`) === 'true' || (f !== 'selected' && (el as HTMLInputElement)[f] === true));
      if (flags.length) out.flags = flags;
      if (kind === 'text') out.textAlign = cs.textAlign === 'center' ? 'CENTER' : /right|end/.test(cs.textAlign) ? 'RIGHT' : 'LEFT';
      return out;
    };
    // Fill the children of `into` (the layer of `el`, or of a hoisted ancestor) from el's child nodes.
    const walk = (el: Element, into: any, owner: Element) => {
      for (const c of el.childNodes) {
        if (c.nodeType === Node.TEXT_NODE) {
          const t = c.textContent?.trim();
          if (t) into.children.push({ layer: unique(`${into.layer}-text`), kind: 'text', id: into.id, text: drawn(t, el), size: { w: 0, h: 0 }, children: [], grow: 0, selfAlign: 'auto', css: {}, textAlign: 'LEFT' });
          continue;
        }
        if (!(c instanceof Element) || !shown(c)) continue;
        const part = c.getAttribute('data-helix-part');
        const of = componentOf(c);
        if (of && !of.container) { into.children.push({ ...node(c, part ?? of.component, 'instance', owner), of: { component: of.component, props: of.props } }); continue; }
        if (of) warnings.push(`${of.component} inside ${into.layer} wraps other content: an instance can't hold it, so its layers are drawn here`);
        if (c.tagName === 'TR') { into.children.push(row(c, part ?? `${into.layer}-row`, owner)); continue; }
        if (c.tagName.toLowerCase() === 'svg') {
          into.children.push({ ...node(c, part ?? `${into.layer}-icon`, 'icon', owner), icon: iconOf(c) });
          continue;
        }
        if (part && part !== 'icon-root') into.children.push(build(c, part, owner));
        else if (part === 'icon-root' && c.querySelector('svg')) { const svg = c.querySelector('svg')!; into.children.push({ ...node(c, `${into.layer}-icon`, 'icon', owner), icon: iconOf(svg) }); }
        else {
          if (boxy(getComputedStyle(c))) warnings.push(`<${c.tagName.toLowerCase()}> inside ${into.layer} draws a box (padding/border/background) but has no data-helix-part: its children were hoisted into ${into.layer}`);
          walk(c, into, owner);
        }
      }
    };
    const row = (tr: Element, layer: string, parent: Element): any => {
      const me = node(tr, layer, 'frame', parent);
      const cells = [...tr.children].filter(shown);
      const filled = cells.map(c => !!c.textContent?.trim() || !!c.children.length || !/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(c).backgroundColor));
      const from = filled.indexOf(true), to = filled.lastIndexOf(true);
      me.layout = { mode: 'HORIZONTAL', primary: from > 0 ? 'MAX' : 'MIN', counter: 'CENTER', wrap: false, stretch: false };
      if (from > 0 || to < cells.length - 1) me.rowWidth = me.size.w;
      if (from > 0 && to < cells.length - 1) warnings.push(`${me.layer}: empty cells on both sides, only one side can be aligned`);
      for (const c of from < 0 ? [] : cells.slice(from, to + 1)) {
        const cs = getComputedStyle(c);
        const cell = node(c, c.getAttribute('data-helix-part') ?? `${layer}-cell`, 'frame', tr);
        cell.layout = { mode: 'HORIZONTAL', primary: cs.textAlign === 'center' ? 'CENTER' : /right|end/.test(cs.textAlign) ? 'MAX' : 'MIN', counter: cs.verticalAlign === 'top' ? 'MIN' : cs.verticalAlign === 'bottom' ? 'MAX' : 'CENTER', wrap: false, stretch: false };
        walk(c, cell, c);
        me.children.push(cell);
      }
      return me;
    };
    const build = (el: Element, part: string, parent: Element | null): any => {
      // the component IS a drawing (Spinner's root is its <svg>): the variant is a frame holding it as one vector layer
      if (!parent && el.tagName.toLowerCase() === 'svg') {
        const me = node(el, part, 'frame', parent);
        me.layout = { mode: 'HORIZONTAL', primary: 'CENTER', counter: 'CENTER', wrap: false, stretch: false };
        me.children.push({ ...me, layer: unique(`${part}-vector`), kind: 'icon', children: [], layout: undefined, icon: iconOf(el) });
        return me;
      }
      const kids = [...el.children].filter(shown);
      const svgOnly = kids.length === 1 && (kids[0]!.tagName.toLowerCase() === 'svg' || kids[0]!.getAttribute('data-helix-part') === 'icon-root') && !el.textContent?.trim();
      const cs = getComputedStyle(el);
      if (svgOnly && !boxy(cs)) { const svg = kids[0]!.tagName.toLowerCase() === 'svg' ? kids[0]! : kids[0]!.querySelector('svg')!; return { ...node(el, part, 'icon', parent), icon: iconOf(svg) }; }
      // a field first: a <textarea>'s value is also its textContent, and it is still a field, not a text
      if (!kids.length && el.textContent?.trim() && !/^(input|textarea)$/i.test(el.tagName)) {
        // a box holding only text (Tooltip's bubble: padding, fill and radius around its words) is a frame holding
        // `{part}-text`: as a text layer it would lose its box. The component's root is always a frame
        const painted = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
        if ((!parent || painted) && boxy(cs)) {
          const me = node(el, part, 'frame', parent);
          me.layout = { mode: 'HORIZONTAL', primary: cs.textAlign === 'center' ? 'CENTER' : 'MIN', counter: 'CENTER', wrap: false, stretch: false };
          me.children.push({ layer: unique(`${part}-text`), kind: 'text', id: me.id, text: drawn(el.textContent.trim(), el), size: { w: 0, h: 0 }, children: [], grow: 1, selfAlign: 'auto', css: {}, textAlign: me.textAlign ?? 'LEFT' });
          return me;
        }
        return { ...node(el, part, 'text', parent), text: drawn(el.textContent.trim(), el) };
      }
      if (!kids.length && /^(input|textarea)$/i.test(el.tagName)) {
        const f = el as HTMLInputElement;
        const text = f.value || f.placeholder || ' ';
        // a field that is its own bordered box (Combobox's <input>: border, fill and padding on the input itself) is a
        // frame holding its text, `{part}-text`, like an element with a text node; a bare one (Input's field inside
        // input-wrapper) stays one text layer
        if (boxy(cs)) {
          const me = node(el, part, 'frame', parent);
          // a <textarea>'s text starts at the top; its height comes from rows, not from its text: kept as a min height
          const multi = /^textarea$/i.test(el.tagName);
          me.layout = { mode: 'HORIZONTAL', primary: 'MIN', counter: multi ? 'MIN' : 'CENTER', wrap: false, stretch: false };
          if (multi) me.intrinsicHeight = true;
          me.children.push({ layer: unique(`${part}-text`), kind: 'text', id: me.id, text, size: { w: 0, h: 0 }, children: [], grow: 1, selfAlign: 'auto', css: {}, textAlign: me.textAlign ?? 'LEFT' });
          return me;
        }
        return { ...node(el, part, 'text', parent), text };
      }
      const me = node(el, part, 'frame', parent);
      walk(el, me, el);
      return me;
    };
    const rootPart = root.getAttribute('data-helix-part') ?? 'root';
    return { tree: build(root, rootPart, null), warnings };
  }, { rootSel, components });
}

/** spec.inlineStart: move an absolutely placed start icon into the field's flow, with the field's start padding and gap
 *  bound to the given tokens (their px values read from the page). */
async function inlineStart(tree: BpNode, o: NonNullable<Spec['inlineStart']>, page: Page) {
  const find = (n: BpNode, l: string, parent: BpNode | null): [BpNode, BpNode | null] | null => { if (n.layer === l) return [n, parent]; for (const c of n.children) { const f = find(c, l, n); if (f) return f; } return null; };
  const into = find(tree, o.into, null)?.[0], hit = find(tree, o.icon, null);
  if (!into || !hit || !hit[1]) return;
  const [icon, parent] = hit;
  parent!.children = parent!.children.filter(c => c !== icon);
  delete (icon as any).absolute;
  into.children.unshift(icon);
  const px = (v: string) => page.evaluate(v => { const d = document.createElement('div'); d.style.paddingLeft = `var(${v})`; document.body.appendChild(d); const r = parseFloat(getComputedStyle(d).paddingLeft); d.remove(); return r; }, v);
  const bindTo = async (v: string) => { const chain = tokenChain(v); return { value: await px(v), token: chain[0] ?? null, figma: figmaTarget(chain, 'variable') }; };
  into.bind = { ...(into.bind ?? {}), paddingLeft: await bindTo(o.paddingLeft), itemSpacing: await bindTo(o.itemSpacing) };
}

const BOX = { paddingTop: 'padding-top', paddingRight: 'padding-right', paddingBottom: 'padding-bottom', paddingLeft: 'padding-left', itemSpacing: 'gap', cornerRadius: 'border-top-left-radius', strokeWeight: 'border-top-width', width: 'width', height: 'height', minWidth: 'min-width', minHeight: 'min-height' } as const;
const TYPE = ['font-size', 'line-height', 'font-weight', 'font-family'];

async function mark(page: Page, id: string) {
  await page.evaluate(id => {
    document.querySelectorAll('[data-figma-measure]').forEach(e => e.removeAttribute('data-figma-measure'));
    document.querySelector(`[data-figma-bp="${id}"]`)?.setAttribute('data-figma-measure', '');
  }, id);
}
/** The value code DECLARES for `prop` on the marked element, whatever it is (a var, 100%, auto…) — width/height only. */
async function declaredAny(cdp: CDPSession, prop: string): Promise<string | null> {
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-figma-measure]' });
  if (!nodeId) return null;
  const matched: any = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
  const styles = [matched.inlineStyle, ...[...(matched.matchedCSSRules ?? [])].reverse().map((m: any) => m.rule.style)].filter(Boolean);
  for (const st of styles) for (const cp of st.cssProperties ?? []) if (!cp.disabled && cp.parsedOk !== false && cp.name === prop && cp.value) return cp.value;
  return null;
}

/** Sizing, bindings and text styles of every layer (light, the variant's first state). */
async function measureTree(page: Page, cdp: CDPSession, s: Skel, parentMode: string | null, parentStretch: boolean, warnings: string[], key: string): Promise<BpNode> {
  await mark(page, s.id);
  const cs = (p: string) => page.evaluate(p => getComputedStyle(document.querySelector('[data-figma-measure]')!).getPropertyValue(p), p);
  const bind: Record<string, Bound> = {};
  let textStyle: string | null | undefined;
  let font: BpNode['font'];
  let shadow: string | undefined;
  const sizing: BpNode['sizing'] = { h: 'HUG', v: 'HUG' };
  if (s.kind === 'frame') {
    const vertical = s.layout?.mode === 'VERTICAL';
    for (const [figmaProp, cssProp0] of Object.entries(BOX)) {
      const cssProp = cssProp0 === 'gap' ? (vertical ? 'row-gap' : 'column-gap') : cssProp0;
      const declared = figmaProp === 'width' || figmaProp === 'height' ? await declaredAny(cdp, cssProp) : 'measure';
      if (declared === null || declared === 'auto' || /fit-content|max-content|min-content/.test(declared ?? '')) continue;
      if (declared === '100%') { if (figmaProp === 'width') sizing.h = 'FILL'; else sizing.v = 'FILL'; continue; }
      const raw = await cs(cssProp);
      // a % radius (`border-radius: 50%` on Switch's thumb) is drawn at its px size and reported: it comes from no token
      const pct = figmaProp === 'cornerRadius' && /%$/.test(raw) ? parseFloat(raw) / 100 * Math.min(s.size.w, s.size.h) : NaN;
      const value = /px$/.test(raw) ? Math.round(parseFloat(raw) * 100) / 100 : Number.isFinite(pct) ? Math.round(pct * 100) / 100 : raw === 'normal' ? 0 : NaN;
      if (!Number.isFinite(value) || (value === 0 && figmaProp !== 'width' && figmaProp !== 'height')) continue;
      let v = await declaredVar(page, cdp, cssProp);
      // `gap: inherit` (Chip's button takes its shell's gap): the token is declared on the parent
      for (let up = 0; !v && up < 4 && ((await declaredAny(cdp, cssProp)) ?? (await declaredAny(cdp, cssProp0))) === 'inherit'; up++) {
        await page.evaluate(() => { const el = document.querySelector('[data-figma-measure]'); const a = el?.parentElement; if (a) { el!.removeAttribute('data-figma-measure'); a.setAttribute('data-figma-measure', ''); } });
        v = await declaredVar(page, cdp, cssProp);
      }
      await mark(page, s.id);
      const chain = v ? tokenChain(v) : [];
      bind[figmaProp] = { value, token: chain[0] ?? null, figma: figmaTarget(chain, 'variable') };
      if (figmaProp === 'width') sizing.h = 'FIXED';
      if (figmaProp === 'height') sizing.v = 'FIXED';
      // a hand-typed number is allowed for sizes (min/max/width, ADR-002 › Token policy) — never for padding, gap or radius
      if (!v && !['width', 'height', 'minWidth', 'minHeight', 'strokeWeight'].includes(figmaProp)) warnings.push(`${key} › ${s.layer} ${figmaProp} = ${value}px comes from no --helix-* token${Number.isFinite(pct) ? ` (code: ${raw})` : ''}`);
    }
  }
  if (s.kind === 'frame') {
    // corners that differ (a range's band: round on its outer side only) are bound one by one
    const corners = { topLeftRadius: 'border-top-left-radius', topRightRadius: 'border-top-right-radius', bottomLeftRadius: 'border-bottom-left-radius', bottomRightRadius: 'border-bottom-right-radius' };
    const px = Object.fromEntries(await Promise.all(Object.entries(corners).map(async ([k, p]) => [k, parseFloat(await cs(p)) || 0])));
    if (new Set(Object.values(px)).size > 1) {
      delete bind.cornerRadius;
      for (const [k, p] of Object.entries(corners)) {
        if (!px[k]) continue;
        // logical properties (border-start-end-radius) declare them in code: the same corner, left to right
        const logical = { topLeftRadius: 'border-start-start-radius', topRightRadius: 'border-start-end-radius', bottomLeftRadius: 'border-end-start-radius', bottomRightRadius: 'border-end-end-radius' }[k]!;
        const v = (await declaredVar(page, cdp, p)) ?? (await declaredVar(page, cdp, logical));
        const chain = v ? tokenChain(v) : [];
        bind[k] = { value: px[k]!, token: chain[0] ?? null, figma: figmaTarget(chain, 'variable') };
        if (!v) warnings.push(`${key} › ${s.layer} ${k} = ${px[k]}px comes from no --helix-* token`);
      }
    }
    // a border on some sides only (List's rows: bottom): each side's weight, 0 where there is none
    const sides = Object.fromEntries(await Promise.all((['Top', 'Right', 'Bottom', 'Left'] as const).map(async k => [k, parseFloat(await cs(`border-${k.toLowerCase()}-width`)) || 0])));
    if (new Set(Object.values(sides)).size > 1) {
      delete bind.strokeWeight;
      for (const [k, w] of Object.entries(sides)) {
        const v = w ? await declaredVar(page, cdp, `border-${k.toLowerCase()}-width`) : null, chain = v ? tokenChain(v) : [];
        bind[`stroke${k}Weight`] = { value: w, token: chain[0] ?? null, figma: figmaTarget(chain, 'variable') };
      }
    }
    // its elevation (ADR-002 › Elevation): the shadow token code applies → the Effect Style named after its scale
    { await mark(page, s.id); const v = await declaredVar(page, cdp, 'box-shadow'); const sh = v ? tokenChain(v).find(p => /^(semantic|primitive)\.shadow\./.test(p)) : undefined; if (sh) shadow = `shadow / ${sh.split('.').at(-1)}`; }
    if (s.rowWidth) { sizing.h = 'FIXED'; bind.width = { value: s.rowWidth, token: null, figma: null }; }
    // a control whose height comes from an attribute (a <textarea>'s rows), not from its content: its drawn height is
    // its min height, a number by hand (sizes may be, ADR-002 › min/max)
    if (s.intrinsicHeight && sizing.v === 'HUG' && s.size.h > (bind.minHeight?.value ?? 0) + 0.5) bind.minHeight = { value: s.size.h, token: null, figma: null };
  }
  if (s.kind === 'icon') for (const p of ['width', 'height'] as const) { // the token that sizes the icon's slot
    const v = await declaredVar(page, cdp, p), chain = v ? tokenChain(v) : [];
    const figma = figmaTarget(chain, 'variable');
    if (figma && Math.abs(parseFloat(await cs(p)) - (s.icon?.size ?? 0)) < 0.5) bind[p] = { value: s.icon!.size, token: chain[0] ?? null, figma };
  }
  if (s.kind === 'instance') {
    if ((await declaredAny(cdp, 'width')) === '100%') sizing.h = 'FILL';
  }
  if (s.kind === 'text') {
    // the Text Style its typography comes from, climbing to the element that sets the font (often the control, not the label)
    for (let up = 0; up <= 8 && !textStyle; up++) {
      const moved = up === 0 || await page.evaluate(() => { const el = document.querySelector('[data-figma-measure]'); const a = el?.parentElement; if (!a) return false; el!.removeAttribute('data-figma-measure'); a.setAttribute('data-figma-measure', ''); return true; });
      if (!moved) break;
      for (const p of TYPE) { const v = await declaredVar(page, cdp, p); const t = v ? figmaTarget(tokenChain(v), 'textStyle') : null; if (t) { textStyle = t; break; } }
    }
    if (!textStyle) {
      warnings.push(`${key} › ${s.layer.replace(/ \d+/, '')}: its typography comes from no semantic.textStyle — no Text Style to apply`);
      // drawn with code's own size, line height and weight, so Figma looks like code until the owner picks a Text Style
      await mark(page, s.id);
      const [size, lh, weight, family] = await Promise.all(['font-size', 'line-height', 'font-weight', 'font-family'].map(cs));
      font = { size: parseFloat(size!), lineHeight: lh === 'normal' ? Math.round(parseFloat(size!) * 1.2) : parseFloat(lh!), weight: parseInt(weight!, 10), family: family!.split(',')[0]!.replace(/["']/g, '').trim() };
    }
  }
  // which token each color comes from, in this first state: build.ts uses it when the color matches (a thumb on
  // text/inverse isn't found by searching fill-* tokens); other states are matched by their light/dark pair
  const vars: NonNullable<BpNode['vars']> = {};
  const colorVar = async (prop: string, climb: boolean) => {
    await mark(page, s.id);
    for (let up = 0; up <= (climb ? 8 : 0); up++) {
      if (up && !(await page.evaluate(() => { const el = document.querySelector('[data-figma-measure]'); const a = el?.parentElement; if (!a) return false; el!.removeAttribute('data-figma-measure'); a.setAttribute('data-figma-measure', ''); return true; }))) break;
      const v = await declaredVar(page, cdp, prop);
      if (v) { const t = figmaTarget(tokenChain(v), 'variable'); if (t?.startsWith('semantic.color.')) return t; return null; }
    }
    return null;
  };
  if (s.kind === 'frame' && !s.layer.endsWith('-text')) {
    const f = await colorVar('background-color', false); if (f) vars.fill = f;
    const side = (['top', 'bottom', 'left', 'right'] as const).find(k => bind[`stroke${k[0]!.toUpperCase()}${k.slice(1)}Weight`]?.value) ?? 'top';
    const b = await colorVar(`border-${side}-color`, false); if (b) vars.stroke = b;
  }
  if (s.kind === 'text' || s.kind === 'icon') { const t = await colorVar('color', true); if (t) vars.text = t; }
  await mark(page, s.id);
  // how it sits in its parent's auto layout
  if (parentMode && !s.absolute) {
    const blockLevel = /^(block|flex|grid|table|list-item)$/.test(s.css.display ?? '');
    const stretches = /^(auto|normal|stretch)$/.test(s.selfAlign) ? parentStretch : s.selfAlign === 'stretch';
    if (parentMode === 'HORIZONTAL') {
      if (s.grow > 0 && sizing.h !== 'FIXED') sizing.h = 'FILL';
      if (stretches && sizing.v !== 'FIXED' && s.kind === 'frame') sizing.v = 'FILL';
    } else {
      if (s.grow > 0 && sizing.v !== 'FIXED') sizing.v = 'FILL';
      if ((blockLevel || stretches) && sizing.h !== 'FIXED' && s.kind !== 'icon') sizing.h = 'FILL';
    }
  }
  const children: BpNode[] = [];
  for (const c of s.children) children.push(await measureTree(page, cdp, c, s.kind === 'frame' ? s.layout!.mode : null, !!(s.layout as any)?.stretch, warnings, key));
  const { css: _c, grow: _g, selfAlign: _a, parentMode: _p, rowWidth: _r, ...rest } = s;
  const layout = s.layout ? { mode: s.layout.mode, primary: s.layout.primary, counter: s.layout.counter, wrap: s.layout.wrap } : undefined;
  return { ...rest, ...(layout ? { layout } : {}), sizing, ...(Object.keys(bind).length ? { bind } : {}), ...(textStyle !== undefined ? { textStyle } : {}), ...(font ? { font } : {}), ...(shadow ? { shadow } : {}), ...(Object.keys(vars).length ? { vars } : {}), children };
}

/** Computed colors of every marked layer, in the current interaction state and theme. */
const frames = (t: Skel): Skel[] => [...(t.kind === 'frame' ? [t] : []), ...t.children.flatMap(frames)];

async function paints(page: Page, tree: Skel): Promise<Record<string, Paint>> {
  const flat: { layer: string; id: string; kind: string; textChild: boolean }[] = [];
  (function f(n: Skel) { if (n.kind === 'instance') return; flat.push({ layer: n.layer, id: n.id, kind: n.kind, textChild: n.layer.endsWith('-text') && n.kind === 'text' }); n.children.forEach(f); })(tree);
  const raw = await page.evaluate(flat => {
    const out: Record<string, Record<string, string | number>> = {};
    for (const n of flat) {
      const el = document.querySelector(`[data-figma-bp="${n.id}"]`);
      if (!el) continue;
      const cs = getComputedStyle(el), p: Record<string, string | number> = {};
      if (n.kind === 'frame' || (n.kind === 'icon' && !(el instanceof SVGElement) && !n.textChild)) {
        // a one-side border (List's rows: bottom only) is still the stroke, in that side's color
        if (!n.textChild) { p.fill = cs.backgroundColor; const side = (['Top', 'Bottom', 'Left', 'Right'] as const).find(k => parseFloat(cs[`border${k}Width`]) > 0); if (side) p.stroke = cs[`border${side}Color`]; }
        // the focus indicator on this layer, in this state: an outline, or a spread-only box-shadow glow (see expected-styles)
        if (!n.textChild && n.kind === 'frame') { const ring = (cs => cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? 'outline' : (m => m ? 'glow:' + parseFloat(m[1]) : null)((/inset/.test(cs.boxShadow) ? null : /(?:^|[\s)])0px 0px 0px (\d+(?:\.\d+)?)px/.exec(cs.boxShadow))))(cs); if (ring) p.ring = ring; }
      }
      // an empty field shows its placeholder
      if (n.kind === 'text') p.text = /^(input|textarea)$/i.test(el.tagName) && !(el as HTMLInputElement).value ? getComputedStyle(el, '::placeholder').color : cs.color;
      if (n.kind === 'icon') {
        const svg = el instanceof SVGElement ? el : el.querySelector('svg');
        if (svg) { const s = getComputedStyle(svg); p.text = [s.stroke, s.fill].find(x => /^rgb|^color/.test(x)) ?? s.color; }
      }
      if (!n.textChild && Number(cs.opacity) < 1) p.opacity = Number(cs.opacity);
      out[n.layer] = p;
    }
    return out;
  }, flat);
  return Object.fromEntries(Object.entries(raw).map(([k, p]) => [k, Object.fromEntries(Object.entries(p).map(([q, x]) => [q, typeof x === 'number' || q === 'ring' ? x : toHex(x)]).filter(([, x]) => x !== 'none'))]));
}

async function interact(page: Page, spec: Spec, scopeSel: string | null, state: string) {
  await page.mouse.move(0, 0);
  const scoped = scopeSel ? page.locator(scopeSel).first() : null;
  const target = !scoped ? page.locator(`[data-helix-part="${spec.target}"]`).first()
    : (await scoped.evaluate((el, t) => el.matches(`[data-helix-part="${t}"]`), spec.target)) ? scoped : scoped.locator(`[data-helix-part="${spec.target}"]`).first();
  if (state === 'hover' || state === 'press') { const box = await target.boundingBox(); if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); }
  if (state === 'press') await page.mouse.down();
  if (state === 'focus') { await page.keyboard.press('Shift'); await (spec.focusTarget ? (scoped ?? page).locator(`[data-helix-part="${spec.focusTarget}"]`).first() : target).focus(); }
  if (state === 'open') { await page.keyboard.press('Escape'); await target.click(); }
  await page.waitForTimeout(350);
}

/** The component's root element: the spec's (root) part, else the outermost part around the target sharing its prefix. */
async function rootSelector(page: Page, spec: Spec, scopeSel: string | null) {
  if (spec.parts['(root)']) {
    const part = spec.parts['(root)'].part;
    return scopeSel && await page.locator(scopeSel).first().evaluate((el, p) => el.matches(`[data-helix-part="${p}"]`), part) ? scopeSel : `${scopeSel ? scopeSel + ' ' : ''}[data-helix-part="${part}"]`;
  }
  const part = await page.evaluate(({ target, scopeSel }) => {
    const sc = scopeSel ? document.querySelector(scopeSel) : document;
    let el = sc?.querySelector(`[data-helix-part="${target}"]`) ?? null;
    const prefix = target.split('-')[0];
    while (el?.parentElement?.closest('[data-helix-part]')?.getAttribute('data-helix-part')?.startsWith(prefix!)) el = el.parentElement.closest('[data-helix-part]');
    return el?.getAttribute('data-helix-part') ?? target;
  }, { target: spec.target, scopeSel });
  // the scope can be the root itself (FAB's scope is fab-root-wrapper, the part the climb ends on)
  if (scopeSel && await page.locator(scopeSel).first().evaluate((el, p) => el.matches(`[data-helix-part="${p}"]`), part).catch(() => false)) return scopeSel;
  return `${scopeSel ? scopeSel + ' ' : ''}[data-helix-part="${part}"]`;
}

async function main() {
  const name = process.argv[2];
  const spec = name ? SPECS[name] : undefined;
  if (!spec) { console.error(`Usage: pnpm figma:blueprint <${Object.keys(SPECS).join('|')}>\n(a component needs a spec in scripts/figma/expected-styles.ts first)`); process.exit(1); }
  const url = process.env.STORYBOOK_URL ?? 'http://localhost:6006';
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); // another installed browser than Playwright's own
  const bp: Blueprint = { $comment: `Generated by pnpm figma:blueprint ${name} from Storybook — do not hand-edit.`, name, states: spec.states, ring: spec.focusTarget ?? spec.target, ...(spec.layerFor ? { layerFor: spec.layerFor } : {}), ...(spec.blueprintArgs && typeof spec.blueprintArgs === 'object' ? { shown: Object.fromEntries(Object.entries(spec.blueprintArgs).filter(([, v]) => typeof v === 'string')) as Record<string, string> } : {}), ...(spec.propertyWhen ? { propertyWhen: spec.propertyWhen } : {}), trees: {}, colors: {}, warnings: [] };
  const components = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../contracts/manifest.json'), 'utf8')).components as { name: string; category: string }[]).filter(c => c.name !== name && c.name !== 'Icon' && c.category !== 'layout').map(c => c.name);
  // the visits of one variant (its states) stay together, so its tree is measured once; the variants run in parallel
  // pages (BLUEPRINT_WORKERS, default 4: Combobox went from 3 min 25 s to about a minute) and are written back in visit order
  const all = visits(name, spec);
  const groups = new Map<string, typeof all>();
  for (const x of all) (groups.get(x.layoutKey) ?? groups.set(x.layoutKey, []).get(x.layoutKey)!).push(x);
  const queue = [...groups.values()];
  const trees: Record<string, BpNode> = {}, colors: Blueprint['colors'] = {};
  const warn: Record<string, { skeleton: string[]; tree: string[] }> = {};
  const worker = async () => {
    // reduced motion + no CSS transitions: a thumb or indicator is measured where it ends, never mid-slide
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    // tsx keeps function names with a __name() helper the page doesn't have: the in-page walkers define named arrows
    await page.addInitScript('globalThis.__name = (f) => f');
    await page.addInitScript(fixToday, FIXED_TODAY); // a calendar marks today: the same day on every run
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
    for (let g = queue.shift(); g; g = queue.shift()) for (const { v, state, storyId, args: args0, scopeSel, vScoped, variantName, layoutKey } of g) {
      const w = (warn[layoutKey] ??= { skeleton: [], tree: [] });
      const ba = typeof spec.blueprintArgs === 'function' ? spec.blueprintArgs(v) : spec.blueprintArgs ?? {};
      await openStory(page, url, storyId, { ...args0, ...ba });
      await page.waitForSelector(scopeSel ?? `[data-helix-part="${spec.target}"]`, { state: 'attached' });
      await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
      const sel = await rootSelector(page, vScoped, scopeSel);
      const sk = await skeleton(page, sel, components);
      if (!sk) { w.tree.push(`${variantName}: no root at ${sel}`); continue; }
      if (!(layoutKey in trees)) {
        for (const x of sk.warnings) if (!w.skeleton.includes(x)) w.skeleton.push(x);
        await cdp.send('CSS.disable').catch(() => {}); await cdp.send('CSS.enable');
        trees[layoutKey] = await measureTree(page, cdp, sk.tree as Skel, null, false, w.tree, layoutKey);
        if (spec.inlineStart) {
          await inlineStart(trees[layoutKey]!, spec.inlineStart, page);
          // its calc padding is replaced by the bound tokens: no warning for it
          w.tree = w.tree.filter(x => !x.includes(`${spec.inlineStart!.into} paddingLeft =`));
        }
      }
      await interact(page, vScoped, scopeSel, state);
      const light = await paints(page, sk.tree as Skel);
      // a color-mix fill (Chip's hover / press) has no variable: record what it mixes, while the state is on
      for (const n of frames(sk.tree as Skel)) {
        await mark(page, n.id);
        const decl = (await declaredAny(cdp, 'background-color')) ?? (await declaredAny(cdp, 'background'));
        const m = decl?.match(/color-mix\(in srgb,\s*var\((--helix-[\w-]+)\)\s+([\d.]+)%\s*,\s*var\((--helix-[\w-]+)\)\s*\)/);
        if (m && light[n.layer]) light[n.layer]!.mix = { a: m[1]!, pct: Number(m[2]), b: m[3]! };
      }
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
      await page.waitForTimeout(150);
      const dark = await paints(page, sk.tree as Skel);
      if (state === 'press') { await page.mouse.move(0, 0); await page.mouse.up(); }
      colors[variantName] = { light, dark };
    }
    await page.close();
  };
  const workers = Math.max(1, Math.min(Number(process.env.BLUEPRINT_WORKERS) || 4, groups.size));
  await Promise.all(Array.from({ length: workers }, worker));
  await browser.close();
  // back in visit order, so the file doesn't change from one run to the next
  const merged = new Set<string>();
  for (const x of all) {
    if (!merged.has(x.layoutKey)) {
      merged.add(x.layoutKey);
      if (x.layoutKey in trees) bp.trees[x.layoutKey] = trees[x.layoutKey]!;
      for (const w of warn[x.layoutKey]?.skeleton ?? []) if (!bp.warnings.includes(w)) bp.warnings.push(w);
      bp.warnings.push(...(warn[x.layoutKey]?.tree ?? []));
    }
    if (colors[x.variantName]) bp.colors[x.variantName] = colors[x.variantName]!;
  }
  // one line per problem, with how many variants have it (not one per variant)
  const count = new Map<string, number>();
  for (const w of bp.warnings) { const k = w.replace(/^[^<›]*? › /, ''); count.set(k, (count.get(k) ?? 0) + 1); }
  bp.warnings = [...count].map(([w, n]) => (n > 1 ? `${w} (${n} variants)` : w));
  const out = path.resolve(import.meta.dirname, '../../.ai/figma-blueprint', `${name}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(bp, null, 2) + '\n');
  const layers = Object.values(bp.trees).reduce((n, t) => n + (function c(x: BpNode): number { return 1 + x.children.reduce((m, k) => m + c(k), 0); })(t), 0);
  console.log(`✅ ${path.relative(process.cwd(), out)} — ${Object.keys(bp.trees).length} variant trees (${layers} layers), ${Object.keys(bp.colors).length} variant × state colors${bp.warnings.length ? `\n⚠️  ${bp.warnings.length} warning(s):\n  ${bp.warnings.join('\n  ')}` : ''}`);
}
main();
