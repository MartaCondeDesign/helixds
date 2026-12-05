import type * as React from 'react';
import type { HelixIconComponent } from '../Icon';

export interface TabsOption {
  value:     string;
  /** The tab's visible text. */
  label:     string;
  /** The content shown when this tab is selected. */
  panel:     React.ReactNode;
  /** Optional icon before the label: the Tabler icon component (not an element), rendered through Icon. */
  icon?:     HelixIconComponent;
  disabled?: boolean;
}

export interface TabsProps {
  /** Accessible name for the tab row (aria-label on the tablist). */
  label:         string;
  options:       TabsOption[];
  /** Controlled selected tab. */
  value?:        string;
  /** Uncontrolled initial tab. Defaults to the first enabled option. */
  defaultValue?: string;
  onChange?:     (value: string) => void;
  className?:    string;
}
