export interface ComboboxOption {
  value:     string;
  label:     string;
  disabled?: boolean;
}

export interface ComboboxProps {
  label:         string;
  /** The options to search and pick from. Typing filters them by label (case-insensitive, contains). */
  options:       ComboboxOption[];
  value?:        string;
  defaultValue?: string;
  onChange?:     (value: string) => void;
  placeholder?:  string;
  description?:  string;
  errorMessage?: string;
  invalid?:      boolean;
  disabled?:     boolean;
  required?:     boolean;
  fullWidth?:    boolean;
  hideLabel?:    boolean;
  id?:           string;
  name?:         string;
  className?:    string;
}
