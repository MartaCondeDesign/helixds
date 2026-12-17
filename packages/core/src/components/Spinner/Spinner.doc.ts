/** Machine-readable component documentation for the Helix Spinner. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Spinner',
  purpose: 'Shows that something is loading or an action is in progress, as a small turning symbol inside a control or on its own.',
  contract: 'contracts/components/Spinner.json',
  a11y: [
    'With a label it is a status message (role="status"): screen readers announce what is loading.',
    'Without a label it is decorative (aria-hidden): the control it sits in says it is busy (aria-busy).',
    'Under prefers-reduced-motion it turns once and stops.',
  ],
  variants: [],
  sizes: ['12', '14', '16', '18', '20', '24', '28', '32', '36', '40'],
  tokens: [
    { part: 'spinner', label: 'duration', token: '--helix-spinner-duration', kind: 'other' },
    { part: 'spinner', label: 'color', value: 'currentColor', kind: 'color', meta: 'Takes the icon color of the control it sits in' },
  ],
  features: [
    'size: Icon\'s size scale; the line width follows the icon stroke rule (ADR-014)',
    'label: makes it a status message; leave it out inside a busy control',
    'Used by Button, IconButton and Input for isLoading',
  ],
  examples: [
    { label: 'Default', code: `<Spinner />` },
    { label: 'On its own', code: `<Spinner size={24} label="Loading results" />` },
  ],
};
