import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { IconInfoCircle } from '@tabler/icons-react';
import { Popover, PopoverDoc, Button, IconButton } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const meta: Meta<typeof Popover> = {
  title:     'Components/Popover',
  component:  Popover,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(PopoverDoc),
  // Figma's order: the props that are Figma variants first, then the rest (each group in code order)
  args: {
    placement: undefined,
    expanded: undefined,
    label: 'Share link',
    children: 'Anyone with the link can view this report.',
    trigger: <Button variant="secondary">Share</Button>,
    defaultExpanded: undefined,
    onExpandedChange: undefined,
  },
  argTypes: {
    placement: { control: 'select', options: ['top', 'bottom', 'left', 'right'] },
    expanded: { control: 'boolean' },
    trigger: { control: false },
    onExpandedChange: { control: false },
  },
};

export default meta;
type Story = StoryObj<typeof Popover>;

export const Default: Story = {};

export const WithActions: Story = {
  args: {
    children: (
      <>
        Anyone with the link can view this report.
        <span style={{ display: 'flex', gap: 'var(--helix-spacing-2xs)' }}>
          <Button>Copy link</Button>
          <Button variant="ghost">Cancel</Button>
        </span>
      </>
    ),
  },
  parameters: {
    docs: { description: { story: 'The body can hold actions. Opening it from the trigger moves focus to the first one.' } },
  },
};

export const OnIconButton: Story = {
  args: {
    label: 'About this metric',
    children: 'Active users counts everyone who signed in at least once in the last 28 days.',
    trigger: <IconButton icon={IconInfoCircle} label="About this metric" variant="ghost" />,
    placement: 'right',
  },
};

export const Opened: Story = {
  // Open on screen for visual checks (a11y, contrast). Hidden from the docs page: it would sit open
  // over the other stories.
  tags: ['!autodocs'],
  args: { defaultExpanded: true },
  play: async () => {
    await waitFor(() => expect(within(document.body).getByRole('dialog', { name: 'Share link' })).toBeVisible());
  },
};

export const KeyboardNavigation: Story = {
  args: {
    children: (
      <>
        Anyone with the link can view this report.
        <span style={{ display: 'flex', gap: 'var(--helix-spacing-2xs)' }}>
          <Button>Copy link</Button>
          <Button variant="ghost">Cancel</Button>
        </span>
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Share' });

    // Enter on the trigger opens the panel and moves focus to its first focusable element
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = await canvas.findByRole('dialog', { name: 'Share link' });
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Copy link' })).toHaveFocus());

    // Tab moves through the content — focus is not trapped
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    // Escape closes it and returns focus to the trigger
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeVisible());
    await expect(trigger).toHaveFocus();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    // Space on the trigger opens it too
    await userEvent.keyboard('[Space]');
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeVisible());
  },
};
