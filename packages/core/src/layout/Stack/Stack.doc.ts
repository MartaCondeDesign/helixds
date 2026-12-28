/** Machine-readable component documentation for the Helix Stack. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Stack',
  purpose: 'Lays its children out in one column or one row with a token gap between them.',
  contract: 'contracts/components/Stack.json',
  a11y: [
    'A native <div> with no role: it groups visually and adds nothing to the accessibility tree.',
    'The visual order is the DOM order, so reading and Tab order follow what is on screen (WCAG 1.3.2).',
  ],
  variants: [
    { name: 'vertical', description: 'The default: the children in a column, like the fields of a form.' },
    { name: 'horizontal', description: 'The children in a row, like Cancel and Save, or a row of chips with wrap.' },
  ],
  sizes: [],
  features: [
    'gap: only the semantic spacing scale (3xs 2px, 2xs 4px, xs 8px, s 12px, m 16px, l 24px, xl 32px), default m',
    'align: start, center, end or stretch across the stack',
    'wrap: a horizontal stack wraps onto the next line with the same gap',
  ],
  examples: [
    { label: 'Form fields', code: `<Stack gap="m"><Input label="Name" /><Input label="Email" /></Stack>` },
    { label: 'Buttons', code: `<Stack orientation="horizontal" gap="2xs"><Button variant="secondary">Cancel</Button><Button>Save</Button></Stack>` },
  ],
};
