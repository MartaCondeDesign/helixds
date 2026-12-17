/** Machine-readable component documentation for the Helix Input. */

import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Input',
  purpose: 'Allows users to enter a single line of free-form text.',
  contract: 'contracts/components/Input.json',
  a11y: [
    'The `label` prop is required. Use `hideLabel` only when a visible label would be redundant.',
    'Pair `invalid` with `errorMessage` so screen readers get a clear validation message.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label / hideLabel: accessible label support',
    'One size, m: no size prop: Input, Select, MultiSelect and Textarea share one size set',
    'invalid / errorMessage: validation state and helper copy',
    'icon / iconEnd: leading and trailing adornments',
    'isLoading: async validation state',
    'fullWidth: expands to container width',
  ],
  examples: [
    { label: 'Default', code: `<Input label="Email" placeholder="you@example.com" />` },
    { label: 'With helper text', code: `<Input label="Username" description="Used for your public profile" />` },
    { label: 'Invalid', code: `<Input label="Email" invalid errorMessage="Enter a valid email address" />` },
  ],
};
