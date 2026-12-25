import type { Meta, StoryObj } from '@storybook/react-vite';
import type * as React from 'react';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { IconActivity, IconLayoutDashboard, IconSettings } from '@tabler/icons-react';
import { Tabs, TabsDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const PROJECT_OPTIONS = [
  { value: 'overview', label: 'Overview' },
  { value: 'activity', label: 'Activity' },
  { value: 'settings', label: 'Settings' },
];

// What each story puts in the panel slot — the consumer picks it from the selected tab.
const CONTENT: Record<string, string> = {
  overview: 'Project overview: status, owners and upcoming dates.',
  activity: 'Recent activity: changes and comments from the last two weeks.',
  members:  'Members: who can see and edit this project.',
  settings: 'Settings: name, permissions and notifications.',
};

// The story holds the selected tab in state and fills the slot with that tab's content.
function WithPanel(args: React.ComponentProps<typeof Tabs>) {
  const [value, setValue] = useState(args.defaultValue ?? 'overview');
  return (
    <Tabs {...args} value={value} onChange={setValue}>
      {args.children ?? CONTENT[value]}
    </Tabs>
  );
}

const meta: Meta<typeof Tabs> = {
  title:     'Components/Tabs',
  component:  Tabs,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(TabsDoc),
  // Figma's order: the props that are Figma variants first, then the rest (each group in code order)
  args: {
    orientation: 'horizontal',
    options: PROJECT_OPTIONS,
    label: 'Project',
    value: undefined,
    defaultValue: undefined,
    onChange: undefined,
    children: undefined,
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    value: { control: false },
    children: { control: 'text', description: 'The panel slot: any content; leave it empty for only the tab row.' },
  },
  render: (args) => <WithPanel {...args} />,
};

export default meta;
type Story = StoryObj<typeof Tabs>;

export const Default: Story = {};

export const TabsOnly: Story = {
  render: (args) => {
    const [value, setValue] = useState('overview');
    return <Tabs {...args} value={value} onChange={setValue} />;
  },
  parameters: {
    docs: { description: { story: 'No children: Tabs is only the tab row (no tabpanel). Show the content wherever the page needs it, from `value`.' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('tabpanel')).toBeNull();
    await expect(canvas.getByRole('tab', { name: 'Overview' })).not.toHaveAttribute('aria-controls');
  },
};

export const WithIcons: Story = {
  args: {
    options: [
      { value: 'overview', label: 'Overview', icon: IconLayoutDashboard },
      { value: 'activity', label: 'Activity', icon: IconActivity },
      { value: 'settings', label: 'Settings', icon: IconSettings },
    ],
  },
};

export const Vertical: Story = {
  args: {
    orientation: 'vertical',
    options: [
      { value: 'overview', label: 'Overview', icon: IconLayoutDashboard },
      { value: 'activity', label: 'Activity', icon: IconActivity },
      { value: 'settings', label: 'Settings', icon: IconSettings },
    ],
  },
  parameters: {
    docs: { description: { story: 'A column of tabs to the left of the panel, for a settings page. Arrow Up/Down move and select.' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('tab', { name: 'Activity' })).toHaveFocus();
    await expect(canvas.getByRole('tab', { name: 'Activity' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowUp}');
    await expect(canvas.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
  },
};

export const WithDisabledTab: Story = {
  args: {
    options: [
      PROJECT_OPTIONS[0]!,
      { ...PROJECT_OPTIONS[1]!, disabled: true },
      PROJECT_OPTIONS[2]!,
    ],
  },
  parameters: {
    docs: { description: { story: 'A disabled tab can\'t be selected; the arrow keys skip it.' } },
  },
};

export const KeyboardNavigation: Story = {
  args: {
    options: [
      PROJECT_OPTIONS[0]!,
      PROJECT_OPTIONS[1]!,
      { value: 'members', label: 'Members', disabled: true },
      PROJECT_OPTIONS[2]!,
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const overview = canvas.getByRole('tab', { name: 'Overview' });
    const activity = canvas.getByRole('tab', { name: 'Activity' });
    const settings = canvas.getByRole('tab', { name: 'Settings' });

    // Tab moves focus into the row, onto the selected tab — the only one in the tab order
    await userEvent.tab();
    await expect(overview).toHaveFocus();
    await expect(overview).toHaveAttribute('aria-selected', 'true');

    // Arrow Right moves and selects; the disabled tab is skipped
    await userEvent.keyboard('{ArrowRight}');
    await expect(activity).toHaveFocus();
    await expect(activity).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('tabpanel', { name: 'Activity' })).toBeVisible();
    await userEvent.keyboard('{ArrowRight}');
    await expect(settings).toHaveFocus();

    // Wraps at the ends
    await userEvent.keyboard('{ArrowRight}');
    await expect(overview).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(settings).toHaveFocus();

    // Home / End
    await userEvent.keyboard('{Home}');
    await expect(overview).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{End}');
    await expect(settings).toHaveAttribute('aria-selected', 'true');

    // Tab leaves the row and lands on the panel
    await userEvent.tab();
    await expect(canvas.getByRole('tabpanel', { name: 'Settings' })).toHaveFocus();
  },
};
