import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Checkbox, CheckboxDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const meta: Meta<typeof Checkbox> = {
  title:     'Components/Checkbox',
  component:  Checkbox,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(CheckboxDoc),
  // Figma's order: the props that are Figma variants first, then the rest (each group in code order)
  args: {
    checked: undefined,
    disabled: undefined,
    invalid: undefined,
    indeterminate: undefined,
    label: 'Accept terms of service',
    description: undefined,
    errorMessage: undefined,
    defaultChecked: undefined,
    onChange: undefined,
    required: undefined,
    id: undefined,
    name: undefined,
    value: undefined,
    'aria-describedby': undefined,
  },
  // Screen-reader only: ids of text elsewhere on the page, nothing to show or edit on the canvas.
  argTypes: { 'aria-describedby': { control: false } },
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

export const AllTypes: Story = {
  // The story fixes each checkbox's label and checked/indeterminate state (and id/name/value, one per instance) — the rest applies to all three
  argTypes: { label: { control: false }, checked: { control: false }, defaultChecked: { control: false }, indeterminate: { control: false }, id: { control: false }, name: { control: false }, value: { control: false } },
  render: ({ description, disabled, required, invalid, errorMessage }) => {
    const [checked, setChecked] = useState(false);
    const shared = { description, disabled, required, invalid, errorMessage };
    return (
      <div style={{ display: 'flex', gap: 'var(--helix-primitive-spacing-100)', alignItems: 'center' }}>
        <Checkbox {...shared} label="Default" checked={checked} onChange={setChecked} />
        <Checkbox {...shared} label="Checked" checked />
        <Checkbox {...shared} label="Indeterminate" indeterminate />
      </div>
    );
  },
  parameters: {
    docs: { description: { story: 'Default (interactive), Checked, and Indeterminate: indeterminate is used in a parent checkbox when only some children are checked.' } },
  },
};

export const WithDescription: Story = {
  args: {
    label:       'Subscribe to changelog',
    description: 'Get a weekly email with new features and fixes.',
    checked:     false,
  },
};

export const Invalid: Story = {
  args: {
    label:        'I agree to the Terms of Service',
    invalid:      true,
    errorMessage: 'You must accept the terms to continue.',
  },
};

export const Disabled: Story = {
  args: { label: 'Disabled' },
  // The story fixes disabled (on) and checked (off / on) — label, description… apply to both
  argTypes: { disabled: { control: false }, checked: { control: false }, defaultChecked: { control: false }, id: { control: false }, name: { control: false }, value: { control: false } },
  render: ({ label, description, required, invalid, errorMessage, indeterminate }) => {
    const shared = { label, description, required, invalid, errorMessage, indeterminate };
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-primitive-spacing-75)' }}>
        <Checkbox {...shared} disabled />
        <Checkbox {...shared} disabled checked />
      </div>
    );
  },
};

export const Group: Story = {
  args: { label: 'Select all' },
  // The story drives checked/indeterminate itself (parent follows its children); id/name/value are one per
  // checkbox. label, description, required and the error state go on the parent, disabled on every one.
  argTypes: {
    checked: { control: false }, defaultChecked: { control: false }, indeterminate: { control: false },
    id: { control: false }, name: { control: false }, value: { control: false },
  },
  render: ({ label, description, required, invalid, errorMessage, disabled }) => {
    const options = ['Design tokens', 'Component library', 'Pattern docs', 'Storybook setup'];
    const [selected, setSelected] = useState<string[]>(['Design tokens', 'Component library']);

    const allChecked  = selected.length === options.length;
    const someChecked = selected.length > 0 && !allChecked;

    function toggle(opt: string) {
      setSelected(prev => prev.includes(opt) ? prev.filter(o => o !== opt) : [...prev, opt]);
    }
    function toggleAll() {
      setSelected(allChecked ? [] : options);
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-primitive-spacing-25)' }}>
        <Checkbox
          label={label}
          description={description}
          required={required}
          invalid={invalid}
          errorMessage={errorMessage}
          disabled={disabled}
          checked={allChecked}
          indeterminate={someChecked}
          onChange={toggleAll}
        />
        {/* 24px = checkbox size (16px) + checkbox gap (8px) — lines each child's own checkbox up
            directly under "Select all"'s label text, not just under its checkbox square. */}
        <div style={{ paddingLeft: 'var(--helix-primitive-spacing-150)', display: 'flex', flexDirection: 'column', gap: 'var(--helix-primitive-spacing-25)' }}>
          {options.map(opt => (
            <Checkbox key={opt} label={opt} disabled={disabled} checked={selected.includes(opt)} onChange={() => toggle(opt)} />
          ))}
        </div>
      </div>
    );
  },
  parameters: {
    docs: { description: { story: 'Parent-child checkbox group with indeterminate state on the parent.' } },
  },
};

export const Required: Story = {
  args: { label: 'I agree to the Terms of Service', required: true },
  parameters: {
    docs: { description: { story: '`required` marks the checkbox as needed before the form submits (`aria-required`) and adds the required indicator.' } },
  },
};

export const KeyboardToggle: Story = {
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox', { name: /Accept terms of service/ });

    // Tab moves focus to the checkbox
    await userEvent.tab();
    await expect(checkbox).toHaveFocus();

    // Space toggles it
    await userEvent.keyboard('[Space]');
    await expect(checkbox).toBeChecked();
    await userEvent.keyboard('[Space]');
    await expect(checkbox).not.toBeChecked();
  },
  parameters: {
    docs: { description: { story: 'Keyboard test (contract `a11y.keyboardNav`): Tab focuses the checkbox, Space toggles it.' } },
  },
};
