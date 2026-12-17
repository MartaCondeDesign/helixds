/** Machine-readable component documentation for the Helix Calendar. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Calendar',
  purpose: 'Shows a month of days so users can pick one day, or a start and an end day for a span.',
  contract: 'contracts/components/Calendar.json',
  a11y: [
    'The `label` prop is required: it names the calendar group. Each month is a `role="grid"` named by its month title.',
    'One tab stop for the days (roving tabindex). Arrow keys move a day or a week, Home/End go to the start and end of the week, Page Up/Down change the month (with Shift, the year), Enter or Space picks.',
    'Each day is announced with its full date; the chosen days carry `aria-selected`, today `aria-current="date"`, and days outside min/max `aria-disabled`.',
  ],
  variants: [
    { name: 'single', description: 'One month, one chosen day.' },
    { name: 'range', description: 'Two months side by side; picks a start and an end day, previewing the span on hover.' },
  ],
  sizes: [],
  features: [
    'Formatting, month and weekday names and the first day of the week come from the browser\'s language (Intl)',
    'Days of the neighbouring months are not drawn: the cells stay empty',
    'min and max dim the days outside them and block picking them',
    'In a range, the span is previewed under the pointer before the second click',
  ],
  examples: [
    { label: 'Single', code: `<Calendar label="Delivery date" value={date} onChange={setDate} />` },
    { label: 'Range', code: `<Calendar label="Stay" range value={stay} onChange={setStay} />` },
  ],
};
