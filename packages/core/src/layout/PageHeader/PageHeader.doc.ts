/** Machine-readable component documentation for the Helix PageHeader. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'PageHeader',
  purpose: 'Introduces a page or major section: title, optional description, and trailing actions in one consistent row.',
  contract: 'contracts/components/PageHeader.json',
  a11y: [
    'level controls the actual heading level (h1/h2) rendered: never skip a level purely to change visual size, use CSS/tokens for that.',
    'Used once per page for level=1; level=2 for a major in-page section header.',
  ],
  variants: [],
  sizes: [],
  features: [
    'level: 1 (h1, default) or 2 (h2) for the actual heading element rendered',
    'actions: trailing slot, typically a Button and/or Badge',
  ],
  examples: [
    { label: 'Default', code: `<PageHeader label="Team" description="Manage members and their access." />` },
    { label: 'With actions', code: `<PageHeader label="Team" actions={<Button variant="primary">Invite member</Button>} />` },
  ],
};
