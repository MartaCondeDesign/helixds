/** Machine-readable component documentation for the Helix Badge. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Badge',
  purpose: 'Communicates status, category labels, or counts in a compact capsule.',
  contract: 'contracts/components/Badge.json',
  a11y: [
    'Keep the label meaningful; never rely on color alone to communicate status.',
    'If an icon is present, treat it as decorative and keep the text readable on its own.',
  ],
  variants: [
    { name: 'neutral', description: 'Default neutral badge for generic labels and counts.' },
    { name: 'info', description: 'Blue semantic badge for informational categories.' },
    { name: 'success', description: 'Green semantic badge for positive or active states.' },
    { name: 'warning', description: 'Orange semantic badge for caution or pending states.' },
    { name: 'danger', description: 'Red semantic badge for destructive or error-related states.' },
  ],
  sizes: ['xs', 's'],
  features: [
    'size: horizontal density preset (documented exception to the global scale)',
    'icon: optional leading 12px icon, fully opt-in (nothing renders unless a caller passes one)',
    'BADGE_ICON_BY_VARIANT: canonical icon shape per variant (info-circle / circle-check / alert-triangle / alert-hexagon, Outline build), matching Toast\'s own icon shapes one-for-one (Toast uses the Filled build of the same four). A convenience mapping, not an automatic default: pass it explicitly when you want the matching shape.',
  ],
  examples: [
    { label: 'Default', code: `<Badge label="Draft" />` },
    { label: 'XS', code: `<Badge size="xs" label="Draft" />` },
    { label: 'With icon', code: `<Badge icon={IconClock} label="Queued" />` },
    { label: 'With the canonical variant icon', code: `<Badge variant="danger" icon={BADGE_ICON_BY_VARIANT.danger} label="Failed" />` },
  ],
};
