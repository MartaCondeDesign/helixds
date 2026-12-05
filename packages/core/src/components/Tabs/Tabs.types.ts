import type * as React from 'react';
import type { HelixIconComponent } from '../Icon';

export interface TabsOption {
  value:     string;
  /** The tab's visible text. */
  label:     string;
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
  /**
   * The panel: a free slot under the tab row, wrapped in one role="tabpanel" labelled by the selected tab.
   * Put anything in it and swap it with `value`/`onChange`. Leave it out and Tabs is only the tab row.
   */
  children?:     React.ReactNode;
  className?:    string;
}
