/** Machine-readable component documentation for the Helix SegmentedControl. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'SegmentedControl',
  purpose: 'Lets users switch between a small, fixed set of mutually exclusive modes or views, with no associated content panel.',
  contract: 'contracts/components/SegmentedControl.json',
  a11y: [
    '`role="radiogroup"` on the root, `role="radio"` + `aria-checked` on each option: not `tablist`/`tab`, since there is no associated panel that changes content (see the SegmentedControl contract).',
    'Roving `tabIndex`: only the checked option is in the Tab order; arrow keys move both focus and selection between options.',
    '`label` is required and becomes the group\'s `aria-label`: this control has no visible legend.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label: required, becomes the group\'s accessible name',
    'options: array of { value, label, icon?, disabled? }; an option with icon is icon-only, its label kept as its accessible name',
    'value / defaultValue: controlled or uncontrolled selection',
    'onChange: selection change handler',
    'disabled: disables the whole group; individual options can also disable themselves',
    'The sliding pill reuses NavItem/Switch\'s Motion layoutId + SPRING_SNAPPY pattern: see the SegmentedControl contract.',
  ],
  examples: [
    {
      label: 'Default',
      code: `<SegmentedControl label="Mode" options={[{ value: 'plan', label: 'Plan' }, { value: 'debug', label: 'Debug' }, { value: 'ask', label: 'Ask' }]} />`,
    },
    {
      label: 'Controlled',
      code: `<SegmentedControl label="Mode" options={options} value={mode} onChange={setMode} />`,
    },
    {
      label: 'With a disabled option',
      code: `<SegmentedControl label="Mode" options={[{ value: 'plan', label: 'Plan' }, { value: 'debug', label: 'Debug', disabled: true }, { value: 'ask', label: 'Ask' }]} />`,
    },
  ],
};
