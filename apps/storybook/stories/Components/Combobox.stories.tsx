import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { Button, Combobox, ComboboxDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const COUNTRIES = [
  'Argentina', 'Australia', 'Austria', 'Belgium', 'Brazil', 'Canada', 'Chile', 'Colombia', 'Denmark', 'Finland',
  'France', 'Germany', 'Greece', 'India', 'Ireland', 'Italy', 'Japan', 'Mexico', 'Netherlands', 'Norway',
  'Peru', 'Poland', 'Portugal', 'Spain', 'Sweden', 'Switzerland', 'United Kingdom', 'United States',
].map(name => ({ value: name.toLowerCase().replace(/ /g, '-'), label: name }));

const meta: Meta<typeof Combobox> = {
  title:     'Components/Combobox',
  component:  Combobox,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(ComboboxDoc),
  args: {
    value: undefined,
    invalid: undefined,
    disabled: undefined,
    fullWidth: undefined,
    hideLabel: undefined,
    options: COUNTRIES,
    label: 'Country',
    placeholder: 'Search a country…',
    defaultValue: undefined,
    onChange: undefined,
    description: undefined,
    errorMessage: undefined,
    required: undefined,
    id: undefined,
    name: undefined,
    className: undefined,
  },
};

export default meta;
type Story = StoryObj<typeof Combobox>;

export const Default: Story = {};

export const Controlled: Story = {
  argTypes: { value: { control: false }, defaultValue: { control: false } }, // the story holds the value in state
  render: (args) => {
    const [value, setValue] = useState('spain');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-primitive-spacing-75)' }}>
        <Combobox {...args} value={value} onChange={setValue} />
        <p style={{ margin: 0, fontSize: 13, color: 'var(--helix-color-text-neutral-light)' }}>
          Selected: <strong>{value}</strong>
        </p>
      </div>
    );
  },
};

export const WithDescription: Story = {
  args: { description: 'Where the invoice is sent.' },
};

export const Invalid: Story = {
  args: { invalid: true, errorMessage: 'Pick a country from the list.' },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'spain' },
  argTypes: { placeholder: { control: false } }, // the chosen value hides the placeholder
};

export const Required: Story = {
  args: { required: true },
  parameters: {
    docs: { description: { story: '`required`: a value must be chosen before the form submits — adds the required indicator and `aria-required`.' } },
  },
};

export const Open: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox', { name: /Country/ }));
  },
  parameters: {
    docs: { description: { story: 'The open state — every option, `aria-expanded="true"` on the field.' } },
  },
};

export const Filtered: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('combobox', { name: /Country/ });
    await userEvent.type(field, 'land');
    await waitFor(() => expect(within(document.body).getAllByRole('option')).toHaveLength(5));
  },
  parameters: {
    docs: { description: { story: 'Typing filters the list by label — "land" keeps Finland, Ireland, Netherlands, Poland and Switzerland, and highlights the first match.' } },
  },
};

export const NoResults: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('combobox', { name: /Country/ });
    await userEvent.type(field, 'zz');
    await within(document.body).findByRole('option', { name: 'No results' });
  },
  parameters: {
    docs: { description: { story: 'Nothing matches: one disabled "No results" row.' } },
  },
};

export const KeyboardNavigation: Story = {
  argTypes: { value: { control: false }, defaultValue: { control: false } }, // the story holds the value in state
  render: (args) => {
    const [value, setValue] = useState<string | undefined>();
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-primitive-spacing-75)' }}>
        <Combobox {...args} {...(value ? { value } : {})} onChange={setValue} />
        <Button variant="secondary">After</Button>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('combobox', { name: /Country/ });
    const highlighted = () => field.getAttribute('aria-activedescendant') ?? '';

    await userEvent.tab();
    await expect(field).toHaveFocus();

    // Arrow Down opens the menu on the first option; Arrow Down/Up move the highlight
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect(highlighted()).toMatch(/argentina$/));
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(highlighted()).toMatch(/australia$/));
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(highlighted()).toMatch(/argentina$/));

    // Escape closes and leaves nothing typed behind; focus stays on the field
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'false'));
    await expect(field).toHaveValue('');
    await expect(field).toHaveFocus();

    // Typing filters and opens on the first match; Enter picks it
    await userEvent.keyboard('spa');
    await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect(highlighted()).toMatch(/spain$/));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'false'));
    await expect(field).toHaveValue('Spain');

    // Half-typed text never stays: Tab closes the menu, puts "Spain" back and moves focus on
    await userEvent.keyboard('fra');
    await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'true'));
    await userEvent.tab();
    await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'false'));
    await expect(field).toHaveValue('Spain');
    await expect(canvas.getByRole('button', { name: 'After' })).toHaveFocus();
  },
  parameters: {
    controlsCheck: { skip: ['placeholder'], reason: 'the play test leaves a value, which hides the placeholder' },
    docs: {
      description: {
        story: 'Keyboard test (contract `a11y.keyboardNav`): arrows open and move the highlight, typing filters, Enter picks, Escape closes, Tab closes and moves focus on — half-typed text never stays.',
      },
    },
  },
};
