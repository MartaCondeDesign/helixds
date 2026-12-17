/** Machine-readable component documentation for the Helix Textarea. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Textarea',
  purpose: 'Lets users enter multi-line free-form text.',
  contract: 'contracts/components/Textarea.json',
  a11y: [
    'The `label` prop is required. Use `hideLabel` only when a visible label would be redundant.',
    'Pair `invalid` with `errorMessage` and keep the counter meaningful when `showCount` is enabled.',
  ],
  variants: [],
  sizes: [],
  features: [
    'label / hideLabel: accessible label support',
    'one size only (the field scale\'s m, owner\'s decision 2026-10-20: like Select and MultiSelect); min-height is a single 32px floor (--helix-textarea-height), visible height is rows-driven',
    'rows: controls visible height',
    'showCount + maxLength: live character counter',
    'resize: native resize behavior',
  ],
  examples: [
    { label: 'Default', code: `<Textarea label="Notes" />` },
    { label: 'With counter', code: `<Textarea label="Bio" maxLength={160} showCount />` },
    { label: 'Invalid', code: `<Textarea label="Feedback" invalid errorMessage="Please add more detail" />` },
  ],
};
