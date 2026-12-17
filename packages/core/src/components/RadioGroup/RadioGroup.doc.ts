/** Machine-readable component documentation for the Helix RadioGroup. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'RadioGroup',
  purpose: 'Lets users pick exactly one option from a small, visible set of mutually exclusive choices.',
  contract: 'contracts/components/RadioGroup.json',
  a11y: [
    'Renders a real `<fieldset>`/`<legend>`: the group `label` is the legend, not a per-option label.',
    'Pair `invalid` with `errorMessage` so screen readers get a clear validation message.',
    'Each option is a real `<input type="radio">` sharing one `name`, so arrow-key navigation works natively.',
  ],
  variants: [
    { name: 'vertical', description: 'Default orientation: options stack top to bottom.' },
    { name: 'horizontal', description: 'Options lay out left to right. Use for short option sets only.' },
  ],
  sizes: [],
  features: [
    'label: required legend for the whole group',
    'options: array of { value, label, description?, disabled? }',
    'orientation: vertical (default) or horizontal layout',
    'value / defaultValue: controlled or uncontrolled selection',
    'invalid / errorMessage: group-level validation state and helper copy',
    'disabled: disables the whole group; individual options can also disable themselves',
  ],
  examples: [
    {
      label: 'Default',
      code: `<RadioGroup label="Plan" options={[{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }]} />`,
    },
    {
      label: 'With descriptions',
      code: `<RadioGroup label="Plan" options={[{ value: 'free', label: 'Free', description: 'Basic features' }, { value: 'pro', label: 'Pro', description: 'Everything, unlimited' }]} />`,
    },
    {
      label: 'Horizontal',
      code: `<RadioGroup label="Size" orientation="horizontal" options={[{ value: 's', label: 'S' }, { value: 'm', label: 'M' }, { value: 'l', label: 'L' }]} />`,
    },
    {
      label: 'Invalid',
      code: `<RadioGroup label="Plan" options={options} invalid errorMessage="Choose a plan to continue" />`,
    },
  ],
};
