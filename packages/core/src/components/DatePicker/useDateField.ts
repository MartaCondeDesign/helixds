import * as React from 'react';
import { formatFieldDate, isOutOfBounds, isSameDay, parseFieldDate, toIsoDate } from '../Calendar/dateUtils';

/**
 * The typed text of one date input (DatePicker's, or each of DateRangePicker's two). The text follows the
 * value; what the user types is read on blur or Enter: a full, real date inside min/max is committed and
 * reformatted, an emptied field commits null, anything else stays as typed (the consumer decides `invalid`).
 */
export function useDateField(date: Date | null, onCommit: (date: Date | null) => void, min?: Date, max?: Date) {
  const [text, setText] = React.useState(() => formatFieldDate(date));
  const key = toIsoDate(date);

  React.useEffect(() => {
    setText(formatFieldDate(date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const commit = () => {
    if (text.trim() === '') {
      if (date) onCommit(null);
      return;
    }
    const parsed = parseFieldDate(text);
    if (!parsed || isOutOfBounds(parsed, min, max)) return;
    setText(formatFieldDate(parsed));
    if (!isSameDay(parsed, date)) onCommit(parsed);
  };

  const inputProps = {
    value: text,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setText(event.target.value),
    onBlur: commit,
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') commit();
    },
  };

  return { text, inputProps };
}
