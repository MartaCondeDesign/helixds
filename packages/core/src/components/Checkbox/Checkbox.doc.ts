/** Machine-readable component documentation for the Helix Checkbox. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Checkbox',
  purpose: 'Lets users toggle a single independent boolean option on or off.',
  contract: 'contracts/components/Checkbox.json',
  a11y: [
    'The `label` prop is required and renders inside a real `<label>` bound to the native checkbox input.',
    'Pair `invalid` with `errorMessage` so screen readers get a clear validation message.',
    '`indeterminate` sets the native `indeterminate` DOM property: it is a visual/AX state only, not a value.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label: required accessible label, rendered next to the control',
    'description / errorMessage: helper copy and validation message',
    'indeterminate: visual "partial selection" state for parent/group checkboxes',
    'checked / defaultChecked: controlled or uncontrolled boolean state',
    'invalid: validation state, pairs with errorMessage',
  ],
  examples: [
    { label: 'Default', code: `<Checkbox label="Accept terms" />` },
    { label: 'With description', code: `<Checkbox label="Marketing emails" description="Occasional product updates" />` },
    { label: 'Indeterminate', code: `<Checkbox label="Select all" indeterminate />` },
    { label: 'Invalid', code: `<Checkbox label="Accept terms" invalid errorMessage="You must accept the terms" />` },
  ],
};
