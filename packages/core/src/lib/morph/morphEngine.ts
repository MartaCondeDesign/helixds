/**
 * Morph engine: one element reshaping into another (container transform), with shared parts.
 *
 * Rules (.ai/maps/patterns/morph.md):
 * 1. The visible box of one view becomes the visible box of the other: position, size, fill, border,
 *    radius and shadow travel together.
 * 2. Parts of the same kind pair up by their `data-helix-part` name: `*-icon` with `*-icon`, `*-icon-end`
 *    with `*-icon-end`, text (`*-label`, `*-field`, `*-title`, `*-header`, `*-value`, `*-text`) with text. Among text
 *    parts, the pair whose words start the same wins; otherwise they pair in order.
 * 3. Paired parts travel with the box, same duration and curve, changing color, size and weight on the way.
 *    When two texts start with the same words, those words stay and travel; only the rest fades.
 * 4. Everything without a pair fades: out first (`semantic.duration.exit`), in after (`semantic.duration.enter`).
 *
 * Timings are read from the CSS tokens at run time, so an ancestor can override them:
 * opening `--helix-duration-morph`, closing `--helix-duration-slower`, curve `--helix-easing-emphasized`.
 */

export type MorphDirection = 'expand' | 'collapse';

type PartKind = 'icon' | 'icon-end' | 'text';

interface Part {
  el: HTMLElement;
  kind: PartKind;
  rect: DOMRect;
  text: string;
  style: { color: string; fontSize: string; fontWeight: string; fontFamily: string; letterSpacing: string };
}

interface Surface {
  el: HTMLElement;
  rect: DOMRect;
  background: string;
  borderColor: string;
  borderWidth: string;
  radius: string;
  shadow: string;
}

const TEXT_PART = /-(label|field|title|header|value|text)$/;

function kindOf(name: string): PartKind | null {
  if (name.endsWith('-icon-end')) return 'icon-end';
  if (name.endsWith('-icon')) return 'icon';
  if (TEXT_PART.test(name)) return 'text';
  return null;
}

function visible(rect: DOMRect): boolean {
  return rect.width > 1 && rect.height > 1;
}

function isField(el: HTMLElement): el is HTMLInputElement | HTMLTextAreaElement {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

/** The text a part shows, and the box of that text (not of its element). */
function textOf(el: HTMLElement): { text: string; rect: DOMRect; color: string } {
  const cs = getComputedStyle(el);
  if (isField(el)) {
    const text = el.value || el.placeholder;
    const r = el.getBoundingClientRect();
    const left = r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
    const lineHeight = parseFloat(cs.fontSize) * 1.25;
    const top = r.top + r.height / 2 - lineHeight / 2;
    const color = el.value ? cs.color : getComputedStyle(el, '::placeholder').color;
    return { text, rect: new DOMRect(left, top, r.width, lineHeight), color };
  }
  const range = document.createRange();
  range.selectNodeContents(el);
  return { text: (el.textContent ?? '').trim(), rect: range.getBoundingClientRect(), color: cs.color };
}

function collectParts(root: HTMLElement): Part[] {
  const parts: Part[] = [];
  root.querySelectorAll<HTMLElement>('[data-helix-part]').forEach((el) => {
    const kind = kindOf(el.dataset.helixPart ?? '');
    if (!kind) return;
    // A screen-reader-only part (a hidden label) is 1px and clipped: it doesn't show, so it doesn't pair.
    if (!visible(el.getBoundingClientRect())) return;
    const cs = getComputedStyle(el);
    if (kind === 'text') {
      const t = textOf(el);
      if (!t.text || !visible(t.rect)) return;
      parts.push({
        el, kind, rect: t.rect, text: t.text,
        style: { color: t.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily, letterSpacing: cs.letterSpacing },
      });
      return;
    }
    // The glyph's own box: an icon part can be a wider slot around it.
    const rect = (el.querySelector('svg') ?? el).getBoundingClientRect();
    if (!visible(rect)) return;
    parts.push({
      el, kind, rect, text: '',
      style: { color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily, letterSpacing: cs.letterSpacing },
    });
  });
  return parts;
}

function alpha(color: string): number {
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return color === 'transparent' ? 0 : 1;
  const v = (m[1] ?? '').split(/[ ,/]+/).filter(Boolean);
  return v[3] !== undefined ? parseFloat(v[3]) : 1;
}

/** The element that draws the view's box: the largest one with a fill or a border. */
function findSurface(root: HTMLElement): Surface | null {
  let best: Surface | null = null;
  let bestArea = 0;
  const candidates = [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))];
  for (const el of candidates) {
    const cs = getComputedStyle(el);
    const filled = alpha(cs.backgroundColor) > 0;
    const bordered = parseFloat(cs.borderTopWidth) > 0 && alpha(cs.borderTopColor) > 0;
    if (!filled && !bordered) continue;
    const rect = el.getBoundingClientRect();
    const area = rect.width * rect.height;
    if (area > bestArea) {
      bestArea = area;
      best = {
        el, rect,
        background: filled ? cs.backgroundColor : 'rgba(0, 0, 0, 0)',
        borderColor: bordered ? cs.borderTopColor : 'rgba(0, 0, 0, 0)',
        borderWidth: bordered ? cs.borderTopWidth : '0px',
        radius: cs.borderTopLeftRadius,
        shadow: cs.boxShadow === 'none' ? '0 0 0 0 rgba(0, 0, 0, 0)' : cs.boxShadow,
      };
    }
  }
  return best;
}

function words(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** The words two texts start with, in common ("Buscar" and "Buscar componentes" share "Buscar"). */
export function sharedStart(a: string, b: string): string {
  const wa = words(a);
  const wb = words(b);
  const out: string[] = [];
  for (let i = 0; i < Math.min(wa.length, wb.length); i++) {
    const x = wa[i] ?? '';
    const y = wb[i] ?? '';
    if (x.toLowerCase() !== y.toLowerCase()) break;
    out.push(y);
  }
  return out.join(' ');
}

export function pairParts<T extends { kind: PartKind; text: string }>(from: T[], to: T[]): Array<[T, T]> {
  const pairs: Array<[T, T]> = [];
  const used = new Set<T>();
  for (const a of from) {
    const same = to.filter((b) => b.kind === a.kind && !used.has(b));
    if (!same.length) continue;
    let pick: T | undefined = same[0];
    if (a.kind === 'text') {
      const byPrefix = same.filter((b) => sharedStart(a.text, b.text)).sort((x, y) => sharedStart(a.text, y.text).length - sharedStart(a.text, x.text).length);
      if (byPrefix[0]) pick = byPrefix[0];
    }
    if (!pick) continue;
    used.add(pick);
    pairs.push([a, pick]);
  }
  return pairs;
}

function cssTime(root: HTMLElement, name: string, fallback: number): number {
  const v = getComputedStyle(root).getPropertyValue(name).trim();
  if (!v) return fallback;
  return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000;
}

export function morphTimings(root: HTMLElement, direction: MorphDirection) {
  return {
    travel: direction === 'expand' ? cssTime(root, '--helix-duration-morph', 400) : cssTime(root, '--helix-duration-slower', 300),
    exit: cssTime(root, '--helix-duration-exit', 150),
    enter: cssTime(root, '--helix-duration-enter', 250),
    easing: getComputedStyle(root).getPropertyValue('--helix-easing-emphasized').trim() || 'cubic-bezier(0.2, 0, 0, 1)',
  };
}

interface Saved { el: HTMLElement; prop: string; value: string }

/**
 * Animates `fromView` into `toView`. Both are laid out in the same place (`toView` may be hidden
 * with visibility). `done` resolves when every animation has played; `cleanup` removes the layers and
 * puts every style back (call it once the new view shows for real, or to stop early).
 */
export function runMorph(root: HTMLElement, fromView: HTMLElement, toView: HTMLElement, direction: MorphDirection): { done: Promise<void>; cleanup: () => void } {
  const t = morphTimings(root, direction);
  const base = root.getBoundingClientRect();
  const rel = (r: DOMRect) => ({ left: r.left - base.left, top: r.top - base.top, width: r.width, height: r.height });

  const sa = findSurface(fromView);
  const sb = findSurface(toView);
  const pairs = pairParts(collectParts(fromView), collectParts(toView));
  const anims: Animation[] = [];
  const saved: Saved[] = [];
  const set = (el: HTMLElement, prop: string, value: string) => {
    saved.push({ el, prop, value: el.style.getPropertyValue(prop) });
    el.style.setProperty(prop, value);
  };
  const timing = (duration: number, delay = 0): KeyframeAnimationOptions => ({ duration, delay, easing: t.easing, fill: 'both' });

  // Layers: the box under both views, the travelling parts over them.
  const under = document.createElement('div');
  const over = document.createElement('div');
  for (const layer of [under, over]) {
    layer.setAttribute('data-helix-part', 'morph-layer');
    layer.setAttribute('aria-hidden', 'true');
  }
  root.prepend(under);
  root.append(over);

  set(toView, 'visibility', 'visible');

  // 1. The box.
  if (sa && sb) {
    const box = document.createElement('div');
    box.style.position = 'absolute';
    box.style.borderStyle = 'solid';
    box.style.boxSizing = 'border-box';
    under.append(box);
    const a = rel(sa.rect);
    const b = rel(sb.rect);
    anims.push(box.animate([
      { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, backgroundColor: sa.background, borderColor: sa.borderColor, borderWidth: sa.borderWidth, borderRadius: sa.radius, boxShadow: sa.shadow },
      { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, backgroundColor: sb.background, borderColor: sb.borderColor, borderWidth: sb.borderWidth, borderRadius: sb.radius, boxShadow: sb.shadow },
    ], timing(t.travel)));
    for (const s of [sa, sb]) {
      set(s.el, 'background-color', 'transparent');
      set(s.el, 'border-color', 'transparent');
      set(s.el, 'box-shadow', 'none');
    }
    // Both views' own content stays inside the travelling box, never outside it.
    for (const view of [fromView, toView]) {
      const w = view.getBoundingClientRect();
      const clip = (r: DOMRect, radius: string) => `inset(${r.top - w.top}px ${w.right - r.right}px ${w.bottom - r.bottom}px ${r.left - w.left}px round ${radius})`;
      anims.push(view.animate([{ clipPath: clip(sa.rect, sa.radius) }, { clipPath: clip(sb.rect, sb.radius) }], timing(t.travel)));
    }
  }

  // 4. What has no pair fades: the old view out, the new one in.
  anims.push(fromView.animate([{ opacity: 1 }, { opacity: 0 }], { duration: t.exit, easing: 'linear', fill: 'both' }));
  anims.push(toView.animate([{ opacity: 0 }, { opacity: 1 }], { duration: t.enter, delay: t.exit, easing: t.easing, fill: 'both' }));

  // 2 and 3. Paired parts travel.
  for (const [a, b] of pairs) {
    set(a.el, 'visibility', 'hidden');
    set(b.el, 'visibility', 'hidden');
    const ra = rel(a.rect);
    const rb = rel(b.rect);
    if (a.kind !== 'text') {
      // Icons: both glyphs travel together and cross-fade (invisible when it's the same icon).
      for (const [src, fade] of [[a, [1, 0]], [b, [0, 1]]] as const) {
        // A box of the icon's exact size, its glyph filling it: outside its component the part loses its CSS.
        const ghost = document.createElement('div');
        Object.assign(ghost.style, { position: 'absolute', left: '0', top: '0', width: `${src.rect.width}px`, height: `${src.rect.height}px`, transformOrigin: '0 0' });
        const glyph = src.el.querySelector('svg')?.cloneNode(true) as SVGElement | undefined;
        if (glyph) {
          glyph.removeAttribute('width');
          glyph.removeAttribute('height');
          Object.assign(glyph.style, { display: 'block', width: '100%', height: '100%', visibility: 'visible' });
          ghost.append(glyph);
        }
        over.append(ghost);
        const at = (r: { left: number; top: number; width: number }) => `translate(${r.left}px, ${r.top}px) scale(${r.width / src.rect.width})`;
        anims.push(ghost.animate([
          { transform: at(ra), color: a.style.color, opacity: fade[0] },
          { transform: at(rb), color: b.style.color, opacity: fade[1] },
        ], timing(t.travel)));
      }
      continue;
    }
    // Text: the words both start with stay and travel; the rest of each fades.
    const common = sharedStart(a.text, b.text);
    const restA = a.text.slice(common.length);
    const restB = b.text.slice(common.length);
    const ghost = document.createElement('span');
    Object.assign(ghost.style, { position: 'absolute', whiteSpace: 'pre', lineHeight: `${a.rect.height}px`, margin: '0' });
    const head = document.createElement('span');
    head.textContent = common;
    head.style.position = 'relative';
    const tailA = document.createElement('span');
    tailA.textContent = restA;
    const tailB = document.createElement('span');
    tailB.textContent = restB;
    tailB.style.position = 'absolute';
    tailB.style.left = '100%';
    tailB.style.top = '0';
    head.append(tailB);
    ghost.append(head, tailA);
    over.append(ghost);
    anims.push(ghost.animate([
      { left: `${ra.left}px`, top: `${ra.top}px`, lineHeight: `${ra.height}px`, color: a.style.color, fontSize: a.style.fontSize, fontWeight: a.style.fontWeight, fontFamily: a.style.fontFamily, letterSpacing: a.style.letterSpacing },
      { left: `${rb.left}px`, top: `${rb.top}px`, lineHeight: `${rb.height}px`, color: b.style.color, fontSize: b.style.fontSize, fontWeight: b.style.fontWeight, fontFamily: b.style.fontFamily, letterSpacing: b.style.letterSpacing },
    ], timing(t.travel)));
    anims.push(tailA.animate([{ opacity: 1 }, { opacity: 0 }], { duration: t.exit, easing: 'linear', fill: 'both' }));
    anims.push(tailB.animate([{ opacity: 0 }, { opacity: 1 }], { duration: t.enter, delay: t.exit, easing: t.easing, fill: 'both' }));
  }

  let finished = false;
  const cleanup = () => {
    if (finished) return;
    finished = true;
    anims.forEach((a) => a.cancel());
    under.remove();
    over.remove();
    for (const s of saved.reverse()) s.el.style.setProperty(s.prop, s.value);
  };
  const done = Promise.all(anims.map((a) => a.finished)).then(() => undefined);
  return { done, cleanup };
}
