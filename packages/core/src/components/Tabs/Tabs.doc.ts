/** Machine-readable component documentation for the Helix Tabs. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Tabs',
  purpose: 'Switches between sections of related content inside one page: a row of tabs, with an optional panel slot under it for whatever the selected tab shows.',
  contract: 'contracts/components/Tabs.json',
  a11y: [
    '`role="tablist"` on the row, `role="tab"` + `aria-selected` + `aria-controls` on each tab, `role="tabpanel"` + `aria-labelledby` on the panel slot, labelled by the selected tab (the Tabs contract). With no children there is no tabpanel and no `aria-controls`.',
    'Roving `tabIndex` with automatic activation: only the selected tab is in the Tab order; Arrow Left/Right (Up/Down when vertical, with `aria-orientation="vertical"`; wrapping) and Home/End move focus and select at once. Disabled tabs are skipped.',
    'The panel has `tabIndex={0}`, so Tab moves from the tab row into the panel even when it holds no focusable element.',
    '`label` is required and becomes the tablist\'s `aria-label`: the row has no visible heading.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label: required, the tablist\'s accessible name',
    'options: array of { value, label, icon?, disabled? }',
    'children: the panel slot: any content, swapped by the consumer from `value`; leave it out for only the tab row',
    'value / defaultValue: controlled or uncontrolled; defaults to the first enabled tab',
    'onChange: called when the selected tab changes',
    'orientation: `horizontal` (a row above the panel, default) or `vertical` (a column to its left, for a settings page)',
    'The indicator slides between tabs with Motion layoutId + SPRING_SNAPPY, like NavItem and SegmentedControl.',
  ],
  examples: [
    {
      label: 'Default',
      code: `<Tabs label="Project" options={[{ value: 'overview', label: 'Overview' }, { value: 'activity', label: 'Activity' }, { value: 'settings', label: 'Settings' }]} value={tab} onChange={setTab}>\n  {tab === 'overview' ? <Overview /> : tab === 'activity' ? <Activity /> : <Settings />}\n</Tabs>`,
    },
    {
      label: 'Tabs only',
      code: `<Tabs label="Project" options={options} value={tab} onChange={setTab} />`,
    },
  ],
};
