/**
 * Date helpers shared by Calendar, DatePicker and DateRangePicker. Every date is a local calendar day:
 * a Date at 00:00 local time. Formatting and the first day of the week come from the browser's locale
 * (Intl), so the components need no locale prop.
 */

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const isSameDay = (a: Date | null | undefined, b: Date | null | undefined) =>
  !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Same day number in another month, clamped to that month's last day (31 Jan + 1 month = 28/29 Feb). */
export const addMonths = (date: Date, months: number) => {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
};

export const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

export const compareDays = (a: Date, b: Date) => startOfDay(a).getTime() - startOfDay(b).getTime();

export const isOutOfBounds = (date: Date, min?: Date, max?: Date) =>
  (!!min && compareDays(date, min) < 0) || (!!max && compareDays(date, max) > 0);

/** ISO yyyy-mm-dd, the value a native date input submits. */
export const toIsoDate = (date: Date | null | undefined) => {
  if (!date) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** First day of the week for the browser's locale, as Date.getDay() counts it (0 = Sunday). Default Monday. */
export function firstDayOfWeek(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = locale.getWeekInfo?.() ?? locale.weekInfo;
    if (info) return info.firstDay % 7;
  } catch {
    // Older engines: fall through to Monday.
  }
  return 1;
}

const FIELD_FORMAT: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

/** The date as the field shows it, in the locale's short numeric order (31/12/2026, 12/31/2026…). */
export const formatFieldDate = (date: Date | null | undefined) =>
  date ? new Intl.DateTimeFormat(undefined, FIELD_FORMAT).format(date) : '';

/** The order of day, month and year in the locale's numeric date, e.g. ['day', 'month', 'year']. */
function fieldOrder(): ('day' | 'month' | 'year')[] {
  return new Intl.DateTimeFormat(undefined, FIELD_FORMAT)
    .formatToParts(new Date(2026, 11, 31))
    .map(part => part.type)
    .filter((type): type is 'day' | 'month' | 'year' => type === 'day' || type === 'month' || type === 'year');
}

/** The format hint the field shows when it's empty: dd/mm/yyyy in the locale's order and separator. */
export function fieldPlaceholder(): string {
  const parts = new Intl.DateTimeFormat(undefined, FIELD_FORMAT).formatToParts(new Date(2026, 11, 31));
  return parts
    .map(part => (part.type === 'day' ? 'dd' : part.type === 'month' ? 'mm' : part.type === 'year' ? 'yyyy' : part.value))
    .join('');
}

/** Reads what the user typed, in the locale's order, with any separator. Returns null if it isn't a real date. */
export function parseFieldDate(text: string): Date | null {
  const numbers = text.trim().split(/\D+/).filter(Boolean).map(Number);
  if (numbers.length !== 3) return null;
  const order = fieldOrder();
  const value = { day: 0, month: 0, year: 0 };
  order.forEach((type, index) => {
    value[type] = numbers[index] ?? 0;
  });
  if (value.year < 100) value.year += 2000;
  const date = new Date(value.year, value.month - 1, value.day);
  const real = date.getFullYear() === value.year && date.getMonth() === value.month - 1 && date.getDate() === value.day;
  return real ? date : null;
}

/** "Tuesday, 16 December 2026" in the locale: each day cell's accessible name. */
export const formatLongDate = (date: Date) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);

/** "December 2026" in the locale: the month title. */
export const formatMonthTitle = (date: Date) =>
  new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
