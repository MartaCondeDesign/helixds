export type AlertVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface AlertProps {
  /** Semantic tone: sets the tint, border, icon and whether it interrupts a screen reader (danger and warning do). Default: 'info' */
  variant?: AlertVariant;
  /** The title of the message. */
  label: string;
  /** Supporting text under the label. */
  description?: string;
  /** Shows a close (×) button that calls onDismiss. Alert doesn't hide itself: the consumer stops rendering it in response. */
  dismissible?: boolean;
  /** Called when the close button is pressed. */
  onDismiss?: () => void;
  /** Text of the one action button under the message. Omit for no action. */
  primaryActionLabel?: string;
  /** Called when the action button is pressed. */
  onPrimaryAction?: () => void;
  /** Additional className for the root. */
  className?: string;
}
