import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, DateRangePicker, DateRangePickerDoc } from '@helixds/react';
import type { DateRange } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

// The field shows and reads dates in the browser's order (dd/mm/yyyy in Spain, mm/dd/yyyy in the US).
const asTyped = (date: Date) =>
  new Intl.DateTimeFormat(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);

const STAY: DateRange = { start: new Date(2026, 11, 22), end: new Date(2027, 0, 4) };

const meta: Meta<typeof DateRangePicker> = {
  title:     'Components/DateRangePicker',
  component:  DateRangePicker,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(DateRangePickerDoc),
  args: {
    invalid: undefined,
    disabled: undefined,
    fullWidth: undefined,
    hideLabel: undefined,
    label: 'Stay',
    value: undefined,
    defaultValue: undefined,
    onChange: undefined,
    min: undefined,
    max: undefined,
    description: undefined,
    errorMessage: undefined,
    required: undefined,
    id: undefined,
    name: undefined,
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
type Story = StoryObj<typeof DateRangePicker>;

export const Default: Story = {};

export const WithValue: Story = {
  args: { defaultValue: STAY },
};

export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState<DateRange>(STAY);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)' }}>
        <DateRangePicker {...args} value={value} onChange={setValue} />
        <p style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>
          From <strong>{value.start?.toDateString() ?? 'none'}</strong> to <strong>{value.end?.toDateString() ?? 'none'}</strong>
        </p>
      </div>
    );
  },
};

export const WithDescription: Story = {
  args: { description: 'Check-in from 15:00, check-out before 11:00.' },
};

export const WithLimits: Story = {
  args: { min: new Date(2026, 11, 1), max: new Date(2027, 0, 31), defaultValue: STAY, description: 'December and January only.' },
};

export const Invalid: Story = {
  args: { invalid: true, errorMessage: 'Choose the first and the last night.' },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: STAY },
};

export const Required: Story = {
  args: { required: true },
  parameters: {
    docs: { description: { story: '`required`: both days must be entered before the form submits; adds the required indicator and `aria-required`.' } },
  },
};

export const Open: Story = {
  tags: ['!autodocs'],
  args: { defaultValue: STAY },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Choose Stay/ }));
    await waitFor(() => expect(within(document.body).getAllByRole('grid')).toHaveLength(2));
  },
  parameters: {
    docs: { description: { story: 'The open state: two months, the span drawn as one band, focus on its start.' } },
  },
};

export const KeyboardNavigation: Story = {
  render: (args) => {
    const [value, setValue] = useState<DateRange>({ start: null, end: null });
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)' }}>
        <DateRangePicker {...args} value={value} onChange={setValue} />
        <Button variant="secondary">After</Button>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const start = canvas.getByRole('textbox', { name: /Stay start date/ });
    const end = canvas.getByRole('textbox', { name: /Stay end date/ });
    const button = canvas.getByRole('button', { name: /Choose Stay/ });

    // Typing + Enter reads each date; Tab goes start → end
    await userEvent.tab();
    await expect(start).toHaveFocus();
    await userEvent.keyboard(asTyped(new Date(2026, 11, 22)));
    await userEvent.keyboard('{Enter}');
    await expect(start).toHaveValue(asTyped(new Date(2026, 11, 22)));
    await userEvent.tab();
    await expect(end).toHaveFocus();

    // Alt+Arrow Down opens the calendar on the start day
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-12-22'));

    // Picking the end with the keyboard closes it and returns focus to the button
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(end).toHaveValue(asTyped(new Date(2026, 11, 29))));
    await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'false'));
    await expect(button).toHaveFocus();

    // Escape closes an open calendar back to the button
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'true'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'false'));
    await expect(button).toHaveFocus();

    // Tab moves on
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'After' })).toHaveFocus();
  },
  parameters: {
    docs: {
      description: {
        story: 'Keyboard test (contract `a11y.keyboardNav`): type the start and Enter, Tab to the end, Alt+Arrow Down opens the calendar on the start, Enter on a day picks the end and closes, Escape closes back to the button, Tab moves on.',
      },
    },
  },
};
