import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, Calendar, CalendarDoc } from '@helixds/react';
import type { DateRange } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const meta: Meta<typeof Calendar> = {
  title:     'Components/Calendar',
  component:  Calendar,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(CalendarDoc),
  args: {
    range: undefined,
    label: 'Delivery date',
    value: undefined,
    defaultValue: new Date(2026, 11, 16),
    onChange: undefined,
    min: undefined,
    max: undefined,
    className: undefined,
  },
  argTypes: {
    value: { control: false },
    defaultValue: { control: false },
    min: { control: false },
    max: { control: false },
    onChange: { control: false },
  },
};

export default meta;
type Story = StoryObj<typeof Calendar>;

export const Default: Story = {};

export const Range: Story = {
  args: {
    range: true,
    label: 'Stay',
    defaultValue: { start: new Date(2026, 11, 22), end: new Date(2027, 0, 4) },
  },
  parameters: {
    docs: { description: { story: '`range`: two months side by side. The first click is the start, the second the end; before the second click the span is previewed under the pointer.' } },
  },
};

export const WithLimits: Story = {
  args: { min: new Date(2026, 11, 10), max: new Date(2026, 11, 24) },
  parameters: {
    docs: { description: { story: '`min` and `max`: the days outside them are dimmed and can\'t be picked; the month buttons stop at them.' } },
  },
};

export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState<Date>(new Date(2026, 11, 16));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)' }}>
        <Calendar {...args} defaultValue={undefined} value={value} onChange={next => setValue(next as Date)} />
        <p style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>Picked: <strong>{iso(value)}</strong></p>
      </div>
    );
  },
};

export const KeyboardNavigation: Story = {
  render: (args) => {
    const [value, setValue] = useState<Date | DateRange | null>(new Date(2026, 11, 16));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)' }}>
        <Calendar {...args} defaultValue={undefined} value={value} onChange={setValue} />
        <Button variant="secondary">After</Button>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const focusedDate = () => (document.activeElement as HTMLElement | null)?.dataset.date;

    // Tab goes previous month → next month → the days (one tab stop: the chosen day)
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Previous month' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Next month' })).toHaveFocus();
    await userEvent.tab();
    await waitFor(() => expect(focusedDate()).toBe('2026-12-16'));

    // Arrow Left/Right: one day
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(focusedDate()).toBe('2026-12-17'));
    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => expect(focusedDate()).toBe('2026-12-16'));

    // Arrow Up/Down: one week
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(focusedDate()).toBe('2026-12-23'));
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(focusedDate()).toBe('2026-12-16'));

    // Home/End: the first and last day of the week, whatever day the locale starts it on
    await userEvent.keyboard('{Home}');
    const weekStart = focusedDate();
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(new Date(`${focusedDate()}T00:00`).getTime() - new Date(`${weekStart}T00:00`).getTime()).toBe(6 * 864e5));

    // Page Up/Down: a month; with Shift, a year (the month title follows)
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-date="2026-12-16"]')!);
    await waitFor(() => expect(focusedDate()).toBe('2026-12-16'));
    await userEvent.keyboard('{PageDown}');
    await waitFor(() => expect(focusedDate()).toBe('2027-01-16'));
    await userEvent.keyboard('{PageUp}');
    await waitFor(() => expect(focusedDate()).toBe('2026-12-16'));
    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');
    await waitFor(() => expect(focusedDate()).toBe('2027-12-16'));
    await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');
    await waitFor(() => expect(focusedDate()).toBe('2026-12-16'));

    // Enter and Space pick the focused day
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await waitFor(() => expect(canvasElement.querySelector('[data-date="2026-12-17"]')).toHaveAttribute('aria-selected', 'true'));
    await userEvent.keyboard('{ArrowRight}[Space]');
    await waitFor(() => expect(canvasElement.querySelector('[data-date="2026-12-18"]')).toHaveAttribute('aria-selected', 'true'));

    // Tab leaves the grid
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'After' })).toHaveFocus();
  },
  parameters: {
    docs: {
      description: {
        story: 'Keyboard test (contract `a11y.keyboardNav`): Tab reaches the month buttons and the days, arrows move a day or a week, Home/End the week, Page Up/Down a month (Shift: a year), Enter and Space pick.',
      },
    },
  },
};
