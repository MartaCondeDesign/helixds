/** Machine-readable component documentation for the Helix Modal. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Modal',
  purpose: 'A centered modal overlay that interrupts the page for a focused task or decision.',
  contract: 'contracts/components/Modal.json',
  a11y: [
    'Built on native <dialog> opened via showModal(): backdrop, focus trap, Escape-to-close, and top-layer stacking all come from the browser (see the Modal contract).',
    'The title is referenced via aria-labelledby, giving the modal its accessible name.',
    'Modal never closes itself: it always calls onDismiss and expects the consumer to set expanded to false.',
  ],
  variants: [
    { name: 'primary', description: 'The default: the primary footer button is blue.' },
    { name: 'danger', description: 'A destructive decision (delete, remove): the primary footer button is red.' },
  ],
  sizes: [],
  features: [
    'label: the modal\'s title / accessible name',
    'expanded / onDismiss: always controlled, no uncontrolled form',
    'showCloseButton: toggles the header\'s X button',
    'closeOnBackdropClick: toggles dismissal on a backdrop click',
    'variant: danger makes the primary footer button red, for a destructive decision (delete, remove)',
    'primaryActionLabel / onPrimaryAction / secondaryActionLabel / onSecondaryAction: an optional right-aligned footer action pair',
    'tertiaryActionLabel / onTertiaryAction: an optional third action, pinned to the footer\'s bottom-left corner (Button\'s ghost variant)',
  ],
  examples: [
    { label: 'Basic', code: `<Modal label="Project settings" expanded={isOpen} onDismiss={() => setIsOpen(false)}>...</Modal>` },
    { label: 'With actions', code: `<Modal label="Delete project" expanded={isOpen} onDismiss={close} variant="danger" primaryActionLabel="Delete" onPrimaryAction={handleDelete} secondaryActionLabel="Cancel" onSecondaryAction={close}>...</Modal>` },
    { label: 'With a tertiary action', code: `<Modal label="Delete project" expanded={isOpen} onDismiss={close} tertiaryActionLabel="Learn more" onTertiaryAction={openHelp} primaryActionLabel="Delete" onPrimaryAction={handleDelete} secondaryActionLabel="Cancel" onSecondaryAction={close}>...</Modal>` },
  ],
};
