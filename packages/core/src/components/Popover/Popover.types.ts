import type * as React from 'react';

export type PopoverPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface PopoverProps {
  /** The panel's visible title — also its accessible name (aria-labelledby). */
  label: string;
  /** The panel's content: text and, optionally, actions. */
  children: React.ReactNode;
  /** The control that opens and closes the panel (a Button or IconButton). Must forward onClick, ref-less ARIA attributes and focus to its DOM node. */
  trigger: React.ReactElement;
  /** Preferred side of the trigger — flips when there isn't room and is clamped to the viewport (the Tooltip contract). Default: 'bottom' */
  placement?: PopoverPlacement;
  /** Controlled open state. */
  expanded?: boolean;
  /** Uncontrolled initial open state. Default: false */
  defaultExpanded?: boolean;
  /** Called when the panel opens or closes (trigger, Escape, outside click). */
  onExpandedChange?: (expanded: boolean) => void;
  /** Additional className for the root. */
  className?: string;
}
