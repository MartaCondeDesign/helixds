/** Machine-readable component documentation for the Helix DateRangePicker. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'DateRangePicker',
  purpose: 'Lets users enter a span of dates, a start and an end, by typing them or by picking them on a two-month calendar.',
  contract: 'contracts/components/DateRangePicker.json',
  a11y: [
    'The `label` prop is required. The field holds two real text inputs, named "{label} start date" and "{label} end date".',
    'The calendar button opens Helix\'s Popover with a range Calendar (two months); it closes when the second day is picked, and focus returns to the button.',
    'Alt+Arrow Down in either input opens the calendar; Escape closes it.',
  ],
  variants: [],
  sizes: [],
  features: [
    'One field, two dates: start, an arrow, end, and the calendar button',
    'The calendar shows two months and previews the span under the pointer',
    'A typed end before the start clears the start (and the other way round)',
    'With `name`, hidden inputs submit `{name}-start` and `{name}-end` as yyyy-mm-dd',
  ],
  examples: [
    { label: 'Default', code: `<DateRangePicker label="Stay" value={stay} onChange={setStay} />` },
    { label: 'With limits', code: `<DateRangePicker label="Report period" max={today} />` },
  ],
};
