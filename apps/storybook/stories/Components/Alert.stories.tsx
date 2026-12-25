import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Alert, AlertDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const VARIANTS = ['neutral', 'info', 'success', 'warning', 'danger'] as const;

const meta: Meta<typeof Alert> = {
  title: 'Components/Alert',
  component: Alert,
  tags: ['autodocs'],
  parameters: createComponentDocsParameters(AlertDoc),
  // Figma's order: the props that are Figma variants first, then the rest (each group in code order)
  args: {
    variant: 'info',
    label: 'New export format',
    description: 'Reports can now be downloaded as CSV.',
    dismissible: false,
    primaryActionLabel: '',
    onDismiss: fn(),
    onPrimaryAction: fn(),
  },
  argTypes: {
    variant: { control: 'select', options: [...VARIANTS] },
    label: { control: 'text' },
    description: { control: 'text' },
    dismissible: { control: 'boolean' },
    primaryActionLabel: { control: 'text' },
    onDismiss: { control: false },
    onPrimaryAction: { control: false },
  },
};

export default meta;
type Story = StoryObj<typeof Alert>;

const STACK = { display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)', maxWidth: 560 } as const;

export const Default: Story = {
  render: args => (
    <div style={STACK}>
      <Alert {...args} />
    </div>
  ),
};

export const Neutral: Story = {
  args: { variant: 'neutral', label: 'Workspace update', description: 'Billing moves to the new plan on 1 January.' },
  render: args => <div style={STACK}><Alert {...args} /></div>,
};

export const Info: Story = {
  args: { variant: 'info' },
  render: args => <div style={STACK}><Alert {...args} /></div>,
};

export const Success: Story = {
  args: { variant: 'success', label: 'Settings saved', description: 'Your changes apply to every member.' },
  render: args => <div style={STACK}><Alert {...args} /></div>,
};

export const Warning: Story = {
  args: { variant: 'warning', label: 'Storage almost full', description: 'You have used 92% of your 10 GB.', primaryActionLabel: 'Manage storage' },
  render: args => <div style={STACK}><Alert {...args} /></div>,
};

export const Danger: Story = {
  args: {
    variant: 'danger',
    label: 'Payment failed',
    description: "We couldn't charge your card. Update it to keep your plan.",
    primaryActionLabel: 'Update card',
    dismissible: true,
  },
  render: args => <div style={STACK}><Alert {...args} /></div>,
};

export const AllVariants: Story = {
  argTypes: { variant: { control: false } }, // one alert per variant
  render: args => (
    <div style={STACK}>
      {VARIANTS.map(variant => (
        <Alert key={variant} {...args} variant={variant} />
      ))}
    </div>
  ),
};

export const WithActionAndClose: Story = {
  args: { variant: 'warning', label: 'Storage almost full', description: 'You have used 92% of your 10 GB.', primaryActionLabel: 'Manage storage', dismissible: true },
  render: args => <div style={STACK}><Alert {...args} /></div>,
};

export const LabelOnly: Story = {
  args: { variant: 'success', label: 'Settings saved', description: undefined },
  render: args => <div style={STACK}><Alert {...args} /></div>,
};

// Hidden from the sidebar and Docs (!dev, !autodocs) but still run by the test-runner — the keyboard
// play test ADR-005 › Status's "Keyboard" criterion reads (contract a11y.keyboardNav).
export const KeyboardNavigation: Story = {
  tags: ['!dev', '!autodocs'],
  args: {
    variant: 'warning',
    label: 'Storage almost full',
    primaryActionLabel: 'Manage storage',
    dismissible: true,
    onDismiss: fn(),
    onPrimaryAction: fn(),
  },
  render: args => <div style={STACK}><Alert {...args} /></div>,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const action = canvas.getByRole('button', { name: 'Manage storage' });
    const close = canvas.getByRole('button', { name: 'Dismiss' });

    // Tab — the action first, then the close button
    await userEvent.tab();
    await expect(action).toHaveFocus();

    // Enter and Space on the action call onPrimaryAction
    await userEvent.keyboard('{Enter}');
    await expect(args.onPrimaryAction).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('[Space]');
    await expect(args.onPrimaryAction).toHaveBeenCalledTimes(2);

    await userEvent.tab();
    await expect(close).toHaveFocus();

    // Enter and Space on the close button call onDismiss
    await userEvent.keyboard('{Enter}');
    await expect(args.onDismiss).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('[Space]');
    await expect(args.onDismiss).toHaveBeenCalledTimes(2);
  },
};
