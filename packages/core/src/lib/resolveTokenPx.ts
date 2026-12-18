/**
 * Resolves a `--helix-*` CSS custom property to a plain number, for the handful of places a Helix
 * token has to cross into a JS-driven API that only accepts numbers — never a `var(...)` reference.
 * Two call sites today: FAB's speed-dial offsets (Motion's `animate.y` is a numeric px) and Switch's
 * thumb position (same reason). See ADR-002 › Motion and `.ai/maps/patterns/motion-effects.md`.
 *
 * Reads from `el` (defaults to the document root) so a component-scoped override (e.g. a themed subtree)
 * resolves correctly, not just the global `:root` value.
 *
 * Durations come back in milliseconds whatever unit the CSS holds: a production CSS minifier rewrites
 * `4000ms` as `4s`, and a bare parseFloat would turn that into 4 ms — Toast dismissed itself at once and
 * every close transition skipped in built Storybook. `s` is multiplied by 1000; `ms` and px pass through.
 */
export function resolveTokenPx(token: string, el: HTMLElement | null = document.documentElement): number {
  if (!el) return 0;
  const raw = getComputedStyle(el).getPropertyValue(token).trim();
  const value = Number.parseFloat(raw);
  if (Number.isNaN(value)) return 0;
  return /\ds$/i.test(raw) ? value * 1000 : value;
}
