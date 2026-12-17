export interface CheckboxProps {
  label:         string;
  description?:  string;
  errorMessage?: string;
  checked?:      boolean;
  defaultChecked?: boolean;
  onChange?:     (checked: boolean) => void;
  disabled?:     boolean;
  required?:     boolean;
  invalid?:      boolean;
  indeterminate?: boolean;
  id?:           string;
  name?:         string;
  value?:        string;
  /** Ids of more text that describes the checkbox, added after its own description and error. CheckboxGroup sets it to the group's error, so each option reads it (screen readers often skip a fieldset's description). */
  'aria-describedby'?: string;
}
