import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Spinner, SpinnerDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40] as const;

const meta: Meta<typeof Spinner> = {
  title:     'Components/Spinner',
  component:  Spinner,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(SpinnerDoc),
  // Figma variant first (size), then the rest: the same order as the Figma properties (ADR-004 › One prop order)
  args: { size: 16, label: undefined },
  argTypes: {
    size:  { control: 'select', options: [...SIZES] },
    label: { control: 'text' },
  },
};

export default meta;
type Story = StoryObj<typeof Spinner>;

export const Default: Story = {
  parameters: {
    docs: { description: { story: 'Without a label the spinner is decorative (aria-hidden): the control around it says it is busy.' } },
  },
  play: async ({ canvasElement }) => {
    const svg = canvasElement.querySelector('[data-helix-part="spinner"]');
    await expect(svg).toHaveAttribute('aria-hidden', 'true');
  },
};

export const WithLabel: Story = {
  args: { size: 24, label: 'Loading results' },
  parameters: {
    docs: { description: { story: 'On its own, give it a label: it becomes a status message (role="status") and screen readers announce what is loading.' } },
  },
  play: async ({ canvasElement }) => {
    const status = within(canvasElement).getByRole('status', { name: 'Loading results' });
    await expect(status).toBeVisible();
  },
};

export const Sizes: Story = {
  // The story fixes size (every step of Icon's scale); label applies to all of them
  argTypes: { size: { control: false } },
  render: ({ size: _size, ...args }) => (
    <div style={{ display: 'flex', gap: 'var(--helix-primitive-spacing-100)', alignItems: 'center' }}>
      {SIZES.map(size => (
        <div key={size} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--helix-primitive-spacing-25)' }}>
          <Spinner {...args} size={size} />
          <span style={{ fontSize: 'var(--helix-primitive-fontSize-s)', color: 'var(--helix-color-text-neutral-light)' }}>{size}</span>
        </div>
      ))}
    </div>
  ),
  parameters: {
    docs: { description: { story: 'Icon\'s size scale. The line width follows the icon stroke rule (ADR-002 › Icons), so it grows steadily with the size.' } },
  },
};
