import type * as React from 'react';
import type { HelixIconComponent } from '../Icon';

export interface ListOption {
  /** The row's key: unique within the list. */
  value:        string;
  /** The row's main text. */
  label:        string;
  /** Supporting text under the label. */
  description?: string;
  /** Leading Tabler icon component (not an element), rendered at 16px. Decorative. */
  icon?:        HelixIconComponent;
  /** Leading Avatar (size m), decorative; wins over `icon`. `label` defaults to the option's label. */
  avatar?:      { label?: string; src?: string };
  /** Short text at the end of the row: a role, a date, a count. */
  labelEnd?:    string;
  /** Trailing slot: Button, IconButton or Badge. */
  actions?:     React.ReactNode;
}

export interface ListProps {
  /** The rows, in order. */
  options:    ListOption[];
  /** Accessible name of the list, when no heading above it names it. */
  label?:     string;
  /** Additional className for the root <ul>. */
  className?: string;
}
