import type * as React from 'react';

export interface FileInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'type' | 'value'> {
  /** Visible or sr-only label. Required for a11y. */
  label: string;
  /** Hide the label visually (still announced by screen readers). */
  hideLabel?: boolean;
  /** The chosen file fails validation (too big, wrong type). */
  invalid?: boolean;
  /** A file must be chosen before the form is sent. */
  required?: boolean;
  /** Let the user pick several files (native attribute). The field then shows "N files". */
  multiple?: boolean;
  /** File types the picker offers, as the native attribute (".pdf,image/*"). Say the same in `description`. */
  accept?: string;
  /** The button's text. Default: 'Choose file' */
  buttonLabel?: string;
  /** Text shown while no file is chosen. Default: 'No file chosen' */
  placeholder?: string;
  /** Helper text shown below the field. */
  description?: string;
  /** Error text shown when invalid=true. */
  errorMessage?: string;
  /** Expand to 100% of container width. */
  fullWidth?: boolean;
  /** Called when the chosen files change, by the picker or by a drop. Read them from `event.target.files`. */
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
}
