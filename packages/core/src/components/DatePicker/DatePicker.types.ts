import type * as React from 'react';

export interface DatePickerProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'type'> {
  /** Visible or sr-only label. Required for a11y. */
  label: string;
  /** Hide the label visually (still announced by screen readers). */
  hideLabel?: boolean;
  /** Controlled value. null = no date. */
  value?: Date | null;
  /** Uncontrolled initial value. */
  defaultValue?: Date | null;
  /** Called with the new date when the user picks a day or types a full date (null when the field is cleared). */
  onChange?: (value: Date | null) => void;
  /** Earliest day that can be picked or typed. */
  min?: Date | undefined;
  /** Latest day that can be picked or typed. */
  max?: Date | undefined;
  /** Field value fails validation. */
  invalid?: boolean;
  /** Marks field as required. */
  required?: boolean;
  /** Helper text shown below the field. */
  description?: string;
  /** Error text shown when invalid=true. */
  errorMessage?: string;
  /** Expand to 100% of container width. */
  fullWidth?: boolean;
}
