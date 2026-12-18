/**
 * @helixds/wc — Web Components pilot (ADR-001 › Web Components). Registers the four piloted custom elements:
 * <helix-icon>, <helix-badge>, <helix-button>, <helix-tooltip>. Not a full port of @helixds/react.
 *
 * Consumers must load `@helixds/tokens/helix.css` on the page once — custom properties inherit
 * through Shadow DOM, so no per-component token wiring is needed.
 */
export { HelixIcon } from './components/icon/helix-icon';
export { HelixBadge } from './components/badge/helix-badge';
export type { HelixBadgeVariant, HelixBadgeSize } from './components/badge/helix-badge';
export { HelixButton } from './components/button/helix-button';
export type { HelixButtonVariant, HelixButtonSize } from './components/button/helix-button';
export { HelixTooltip } from './components/tooltip/helix-tooltip';
export type { HelixTooltipPlacement } from './components/tooltip/helix-tooltip';
