import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { IconCircleCheck, IconPlayerPause, IconArchive } from '@tabler/icons-react';
import { ChipGroup, ChipGroupDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const STATUS = [
  { value: 'active',   label: 'Active' },
  { value: 'paused',   label: 'Paused' },
  { value: 'draft',    label: 'Draft' },
  { value: 'archived', label: 'Archived' },
];

const meta: Meta<typeof ChipGroup> = {
  title:     'Components/ChipGroup',
  component:  ChipGroup,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(ChipGroupDoc),
  // Figma's order: the props that are Figma variants first, then the rest (each group in code order)
  args: {
    options: STATUS,
    size: 's',
    disabled: undefined,
    label: 'Status',
  },
  argTypes: {
    size: { control: 'select', options: ['s', 'm'] },
  },
};

export default meta;
type Story = StoryObj<typeof ChipGroup>;

export const Default: Story = {};

export const WithIcons: Story = {
  args: {
    options: [
      { value: 'active',   label: 'Active',   icon: IconCircleCheck },
      { value: 'paused',   label: 'Paused',   icon: IconPlayerPause },
      { value: 'archived', label: 'Archived', icon: IconArchive },
    ],
  },
};

export const Wrapping: Story = {
  args: {
    label: 'Skills',
    options: ['Design', 'Research', 'Frontend', 'Backend', 'Writing', 'Data', 'Product', 'Marketing']
      .map(l => ({ value: l.toLowerCase(), label: l })),
  },
  decorators: [Story => <div style={{ maxWidth: 280 }}><Story /></div>],
  parameters: {
    docs: { description: { story: 'When the chips don\'t fit on one line they wrap: rows sit 4px apart, same as the chips.' } },
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  parameters: {
    docs: { description: { story: '`disabled`: every chip disabled.' } },
  },
};

// Hidden from the sidebar and Docs (!dev, !autodocs) but still run by the test-runner — it's the
// keyboard play test ADR-005 › Status's "Keyboard" criterion reads.
export const KeyboardNavigation: Story = {
  tags: ['!dev', '!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Tab moves into the group and from chip to chip
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Active' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Paused' })).toHaveFocus();
  },
};
