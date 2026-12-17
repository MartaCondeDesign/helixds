/** Machine-readable component documentation for the Helix NavItem. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'NavItem',
  purpose: 'A single entry in a persistent navigation list that links to another view.',
  contract: 'contracts/components/NavItem.json',
  a11y: [
    "Always a real <a href>: never a <button> (Button's own contract forbids using it for pure navigation).",
    "current sets aria-current='page', not aria-selected or a custom attribute.",
  ],
  variants: [],
  sizes: [],
  features: [
    'current: the current-view state, aria-current="page" plus a tinted background and brand-colored text/icon',
    'icon: optional leading icon at a fixed 16px',
  ],
  examples: [
    { label: 'Default', code: `<NavItem label="Dashboard" href="/dashboard" icon={IconLayoutDashboard} />` },
    { label: 'Current', code: `<NavItem label="Team" href="/team" icon={IconUsers} current />` },
  ],
};
