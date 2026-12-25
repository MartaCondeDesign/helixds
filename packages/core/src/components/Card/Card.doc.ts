/** Machine-readable component documentation for the Helix Card. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Card',
  purpose: 'Groups related content in a visually distinct, flat surface.',
  contract: 'contracts/components/Card.json',
  a11y: [
    'Card has no implicit landmark role: add one at the usage site only if the card represents a distinct region.',
    'Never Card-wrap individual rows in a dense list: use Table or List/Item edge-to-edge instead.',
  ],
  variants: [],
  sizes: [],
  features: [
    'header: optional title/actions row, 16px above the body, no divider',
    "padding='none': removes body padding for edge-to-edge content like a Table",
  ],
  examples: [
    { label: 'Default', code: `<Card>Widget content</Card>` },
    { label: 'With header', code: `<Card header="Team activity">...</Card>` },
    { label: 'Edge-to-edge content', code: `<Card padding="none"><Table>...</Table></Card>` },
  ],
};
