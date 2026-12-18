/** Machine-readable component documentation for the Helix Switch. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Switch',
  purpose: 'Toggles a single setting on or off immediately, with no separate save step.',
  contract: 'contracts/components/Switch.json',
  a11y: [
    'Renders a real `role="switch"` button plus a visually-hidden native checkbox for form submission.',
    'The `label` prop is required and is bound to the visible control via a real `<label htmlFor>`.',
    'Toggling calls `onChange` immediately: Switch is for instant-effect settings, not for state that needs a separate Save action (use Checkbox for that).',
  ],
  variants: [],
  sizes: ['s', 'm'],
  features: [
    'label: required accessible label',
    'hideLabel: visually hides the label while keeping it as the accessible name',
    'description: optional helper copy below the row',
    'size: s or m track/thumb scale',
    'checked / defaultChecked: controlled or uncontrolled boolean state',
    'onChange fires immediately on toggle: no separate confirm step',
    'Thumb slides via a Motion spring (ADR-002 › Motion) instead of a flat CSS transition; internal only, no new prop',
  ],
  examples: [
    { label: 'Default', code: `<Switch label="Enable notifications" />` },
    { label: 'With description', code: `<Switch label="Auto-save" description="Save changes as you type" />` },
    { label: 'Small', code: `<Switch label="Compact mode" size="s" />` },
    { label: 'Checked', code: `<Switch label="Dark mode" defaultChecked />` },
  ],
};
