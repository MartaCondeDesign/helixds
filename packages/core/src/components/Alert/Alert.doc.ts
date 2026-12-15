/** Machine-readable component documentation for the Helix Alert. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Alert',
  purpose: 'An inline message that stays on the page to tell the user something about the current context — a warning about their plan, a confirmation that a setting was saved, an error the page can\'t recover from on its own.',
  contract: 'contracts/components/Alert.json',
  a11y: [
    'danger and warning use role="alert" (announced at once); neutral, info and success use role="status" (announced politely).',
    'The label says the message in words — the icon is decorative, color is never the only signal.',
    'The close button is a real IconButton named "Dismiss"; the action is a real Button.',
  ],
  variants: [
    { name: 'neutral', description: 'A general notice with no status.' },
    { name: 'info', description: 'Something the user should know about.' },
    { name: 'success', description: 'Confirms that something worked and still holds.' },
    { name: 'warning', description: 'A problem that is coming or needs attention.' },
    { name: 'danger', description: 'An error the page can\'t fix on its own.' },
  ],
  sizes: [],
  tokens: [
    { part: 'alert', label: 'fill (per variant)', token: '--helix-alert-fill-{variant}', kind: 'color' },
    { part: 'alert', label: 'border (per variant)', token: '--helix-alert-border-{variant}', kind: 'color' },
    { part: 'alert-icon', label: 'color (per variant)', token: '--helix-alert-icon-{variant}', kind: 'color' },
    { part: 'alert-label', label: 'text', token: '--helix-alert-text', kind: 'color' },
    { part: 'alert-description', label: 'text', token: '--helix-alert-textDescription', kind: 'color' },
    { part: 'alert', label: 'radius', token: '--helix-alert-radius', kind: 'radius' },
    { part: 'alert', label: 'padding', token: '--helix-alert-padding', kind: 'space' },
    { part: 'alert', label: 'gap', token: '--helix-alert-gap', kind: 'space', axis: 'horizontal' },
    { part: 'alert-content', label: 'gap', token: '--helix-alert-contentGap', kind: 'space', axis: 'vertical' },
    { part: 'alert-action', label: 'padding.top', token: '--helix-alert-actionGap', kind: 'space', axis: 'vertical' },
  ],
  features: [
    'Stays in the page flow until the condition changes or the user closes it — it never hides itself.',
    'description — optional supporting text under the label.',
    'dismissible + onDismiss — a close (×) button; the consumer stops rendering the Alert in response.',
    'primaryActionLabel + onPrimaryAction — one secondary Button under the message.',
  ],
  examples: [
    { label: 'Default', code: `<Alert label="New export format" description="Reports can now be downloaded as CSV." />` },
    {
      label: 'Danger with action and close',
      code: `<Alert variant="danger" label="Payment failed" description="Update your card to keep your plan." primaryActionLabel="Update card" onPrimaryAction={openBilling} dismissible onDismiss={hide} />`,
    },
  ],
};
