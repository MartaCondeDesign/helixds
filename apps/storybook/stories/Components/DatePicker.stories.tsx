import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, DatePicker, DatePickerDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

// The field shows and reads dates in the browser's order (dd/mm/yyyy in Spain, mm/dd/yyyy in the US).
const asTyped = (date: Date) =>
  new Intl.DateTimeFormat(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);

const meta: Meta<typeof DatePicker> = {
  title:     'Components/DatePicker',
  component:  DatePicker,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(DatePickerDoc),
  args: {
    invalid: undefined,
    disabled: undefined,
    fullWidth: undefined,
    hideLabel: undefined,
    label: 'Delivery date',
    value: undefined,
    defaultValue: undefined,
    onChange: undefined,
    min: undefined,
    max: undefined,
    placeholder: undefined,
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
type Story = StoryObj<typeof DatePicker>;

export const Default: Story = {};

export const WithValue: Story = {
  args: { defaultValue: new Date(2026, 11, 16) },
  argTypes: { placeholder: { control: false } }, // the date hides the placeholder
};

export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState<Date | null>(new Date(2026, 11, 16));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)' }}>
        <DatePicker {...args} value={value} onChange={setValue} />
        <p style={{ margin: 0, color: 'var(--helix-color-text-neutral-light)' }}>
          Value: <strong>{value ? value.toDateString() : 'none'}</strong>
        </p>
      </div>
    );
  },
  argTypes: { placeholder: { control: false } },
};

export const WithDescription: Story = {
  args: { description: 'We deliver Monday to Saturday.' },
};

export const WithLimits: Story = {
  args: { min: new Date(2026, 11, 10), max: new Date(2026, 11, 24), defaultValue: new Date(2026, 11, 16), description: 'Between 10 and 24 December.' },
  argTypes: { placeholder: { control: false } },
  parameters: {
    docs: { description: { story: '`min` and `max`: days outside them are dimmed in the calendar and can\'t be picked, and a typed one is not taken.' } },
  },
};

export const Invalid: Story = {
  args: { invalid: true, errorMessage: 'Choose a delivery date.' },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: new Date(2026, 11, 16) },
  argTypes: { placeholder: { control: false } },
};

export const Required: Story = {
  args: { required: true },
  parameters: {
    docs: { description: { story: '`required`: a date must be entered before the form submits; adds the required indicator and `aria-required`.' } },
  },
};

export const Open: Story = {
  tags: ['!autodocs'],
  args: { defaultValue: new Date(2026, 11, 16) },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Choose Delivery date/ }));
    await within(document.body).findByRole('grid');
  },
  parameters: {
    docs: { description: { story: 'The open state: the calendar in its panel, focus on the chosen day.' } },
  },
};

export const KeyboardNavigation: Story = {
  render: (args) => {
    const [value, setValue] = useState<Date | null>(null);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)' }}>
        <DatePicker {...args} value={value} onChange={setValue} />
        <Button variant="secondary">After</Button>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('textbox', { name: /Delivery date/ });
    const button = canvas.getByRole('button', { name: /Choose Delivery date/ });

    // Typing + Enter reads the date
    await userEvent.tab();
    await expect(field).toHaveFocus();
    await userEvent.keyboard(asTyped(new Date(2026, 11, 24)));
    await userEvent.keyboard('{Enter}');
    await expect(field).toHaveValue(asTyped(new Date(2026, 11, 24)));

    // Alt+Arrow Down opens the calendar on the chosen day
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-12-24'));

    // Escape closes it and returns focus to the calendar button
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'false'));
    await expect(button).toHaveFocus();

    // Picking a day with the keyboard fills the field and closes the calendar
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-12-24'));
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await waitFor(() => expect(field).toHaveValue(asTyped(new Date(2026, 11, 25))));
    await expect(button).toHaveFocus();

    // Tab: field → calendar button → on
    await userEvent.click(field);
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'After' })).toHaveFocus();
  },
  parameters: {
    controlsCheck: { skip: ['placeholder'], reason: 'the play test leaves a date, which hides the placeholder' },
    docs: {
      description: {
        story: 'Keyboard test (contract `a11y.keyboardNav`): type a date and Enter, Alt+Arrow Down opens the calendar on that day, Escape closes it back to the button, Enter on a day picks it, Tab moves field → button → on.',
      },
    },
  },
};
