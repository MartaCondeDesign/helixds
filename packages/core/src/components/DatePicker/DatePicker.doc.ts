/** Machine-readable component documentation for the Helix DatePicker. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'DatePicker',
  purpose: 'Lets users enter one date, by typing it or by picking it on a calendar.',
  contract: 'contracts/components/DatePicker.json',
  a11y: [
    'The `label` prop is required. The field is a real text `<input>`: the date can always be typed, in the locale\'s order (dd/mm/yyyy in Spain).',
    'The calendar button opens Helix\'s Popover (a dialog) with a Calendar; focus moves to the chosen day, Escape closes it and returns focus to the button.',
    'Alt+Arrow Down in the field opens the calendar, as on a native date field.',
  ],
  variants: [],
  sizes: [],
  tokens: [
    { part: 'date-picker-wrapper', label: 'Default fill', token: '--helix-input-fill-default', kind: 'color', colorRole: 'background' },
    { part: 'date-picker-wrapper', label: 'Default border', token: '--helix-input-border-default', kind: 'color', colorRole: 'border' },
    { part: 'date-picker-wrapper', label: 'Hover border', token: '--helix-input-border-hover', kind: 'color', colorRole: 'border', state: 'hover' },
    { part: 'date-picker-wrapper', label: 'Focus border', token: '--helix-input-border-focus', kind: 'color', colorRole: 'border', state: 'focus' },
    { part: 'date-picker-wrapper', label: 'Invalid border', token: '--helix-input-border-invalid', kind: 'color', colorRole: 'border' },
    { part: 'date-picker-input', label: 'Value text', token: '--helix-input-text-value', kind: 'color', colorRole: 'text' },
    { part: 'date-picker-input', label: 'Placeholder text', token: '--helix-input-text-placeholder', kind: 'color', colorRole: 'text' },
    { part: 'date-picker-wrapper', label: 'field.height', token: '--helix-input-height-m', kind: 'space', meta: 'One fixed size (32px), Input\'s: no size prop' },
    { part: 'date-picker-wrapper', label: 'radius', token: '--helix-input-radius', kind: 'radius' },
    { part: 'date-picker-root', label: 'gap', token: '--helix-input-gap', kind: 'space', axis: 'vertical', meta: '8px, form-field-spacing pattern' },
  ],
  features: [
    'Input\'s field and tokens, with a calendar button at its end',
    'Type the date or pick it: both fill the same value',
    'min and max block the days outside them, typed or picked',
    'With `name`, a hidden input submits the date as yyyy-mm-dd',
  ],
  examples: [
    { label: 'Default', code: `<DatePicker label="Delivery date" value={date} onChange={setDate} />` },
    { label: 'With limits', code: `<DatePicker label="Appointment" min={today} max={inThreeMonths} />` },
    { label: 'Invalid', code: `<DatePicker label="Birth date" invalid errorMessage="Enter your birth date" />` },
  ],
};
