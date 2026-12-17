import type * as React from 'react';
import type { DateRange } from '../Calendar/Calendar.types';

export interface DateRangePickerProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** Visible or sr-only label. Required for a11y. */
  label: string;
  /** Hide the label visually (still announced by screen readers). */
  hideLabel?: boolean;
  /** Controlled value: { start, end }, either one null while not chosen. */
  value?: DateRange;
  /** Uncontrolled initial value. */
  defaultValue?: DateRange;
  /** Called with the span so far each time the user picks a day or types a full date. */
  onChange?: (value: DateRange) => void;
  /** Earliest day that can be picked or typed. */
  min?: Date | undefined;
  /** Latest day that can be picked or typed. */
  max?: Date | undefined;
  /** Field value fails validation. */
  invalid?: boolean;
  /** Non-interactive state. */
  disabled?: boolean;
  /** Marks field as required: both days must be filled in. */
  required?: boolean;
  /** Helper text shown below the field. */
  description?: string;
  /** Error text shown when invalid=true. */
  errorMessage?: string;
  /** Expand to 100% of container width. */
  fullWidth?: boolean;
  /** Native form field name: the days submit as `{name}-start` and `{name}-end`, yyyy-mm-dd. */
  name?: string;
  /** Optional field id override (the start input's). */
  id?: string;
  /** Additional className for the root. */
  className?: string;
}
