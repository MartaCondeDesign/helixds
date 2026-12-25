import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { useEffect, useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Textarea, TextareaDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const meta: Meta<typeof Textarea> = {
  title:     'Components/Textarea',
  component:  Textarea,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(TextareaDoc),
  // The field brings its own width (320px — every form field shares it, form-field rule); no className width here
  args: {
    value: undefined, // Figma value. (empty / filled) — a variant, so it leads the props, like Select
    invalid: undefined,
    fullWidth: undefined,
    resize: undefined,
    disabled: undefined,
    hideLabel: undefined, // Figma label. (BOOLEAN, rule hide-boolean) — not a variant, right before label
    label: 'Description',
    placeholder: 'Write something…',
    onChange: fn(),
    description: undefined,
    errorMessage: undefined,
    required: undefined,
    rows: undefined,
    maxLength: undefined,
    showCount: undefined,
    className: undefined,
  },
  argTypes: {
    resize:    { control: 'select', options: ['none', 'vertical', 'horizontal', 'both'] },
    rows:      { control: { type: 'number', min: 2, max: 10 } },
    maxLength: { control: 'number' },
    // native <textarea> attributes the docs can't infer — declared so they get a control (and URL args work)
    // native attribute (not in TextareaProps): docgen infers no type, and Storybook then drops a URL `disabled:!true`
    disabled:  { control: 'boolean', type: { name: 'boolean' } },
    required:  { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Textarea>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: { description: 'Shown below the input. Max 500 characters recommended.' },
};

export const WithCharacterCount: Story = {
  args: { maxLength: 280, showCount: true },
  render: (args) => {
    // starts from the value control (and follows it), then the user types
    const [value, setValue] = useState(args.value ?? '');
    useEffect(() => setValue(args.value ?? ''), [args.value]);
    return <Textarea {...args} value={value} onChange={e => setValue(e.target.value)} />;
  },
  parameters: {
    docs: { description: { story: 'Pass `maxLength` + `showCount` to render a live counter.' } },
  },
};

export const Invalid: Story = {
  args: {
    invalid:      true,
    errorMessage: 'This field is required.',
    value:        '',
  },
};

export const Disabled: Story = {
  args: { disabled: true, value: 'This content is read-only and cannot be edited.' },
};

export const NoResize: Story = {
  args: { resize: 'none', rows: 5 },
};

export const FullWidth: Story = {
  args: { fullWidth: true, rows: 4 },
  decorators: [Story => <div style={{ maxWidth: 480 }}><Story /></div>],
};

export const KeyboardFocus: Story = {
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox', { name: /Description/ });

    // Tab focuses the field
    await userEvent.tab();
    await expect(field).toHaveFocus();
    await userEvent.keyboard('First line');
    await expect(field).toHaveValue('First line');

    // Escape blurs it, keeping the value
    await userEvent.keyboard('{Escape}');
    await expect(field).not.toHaveFocus();
    await expect(field).toHaveValue('First line');
  },
  parameters: {
    docs: { description: { story: 'Keyboard test (contract `a11y.keyboardNav`): Tab focuses the field, Escape blurs it without clearing the value.' } },
  },
};
