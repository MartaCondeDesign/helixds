import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, userEvent, within } from '@storybook/test';
import { IconActivity, IconLayoutDashboard, IconSettings } from '@tabler/icons-react';
import { Tabs, TabsDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const PROJECT_OPTIONS = [
  { value: 'overview', label: 'Overview', panel: 'Project overview: status, owners and upcoming dates.' },
  { value: 'activity', label: 'Activity', panel: 'Recent activity: changes and comments from the last two weeks.' },
  { value: 'settings', label: 'Settings', panel: 'Settings: name, permissions and notifications.' },
];

const meta: Meta<typeof Tabs> = {
  title:     'Components/Tabs',
  component:  Tabs,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(TabsDoc),
  // Figma's order: the props that are Figma variants first, then the rest (each group in code order)
  args: {
    options: PROJECT_OPTIONS,
    label: 'Project',
    value: undefined,
    defaultValue: undefined,
    onChange: undefined,
  },
};

export default meta;
type Story = StoryObj<typeof Tabs>;

export const Default: Story = {
  argTypes: { value: { control: false }, defaultValue: { control: false } }, // the story holds the value in state
  render: (args) => {
    const [value, setValue] = useState('overview');
    return <Tabs {...args} value={value} onChange={setValue} />;
  },
};

export const WithIcons: Story = {
  args: {
    options: [
      { value: 'overview', label: 'Overview', icon: IconLayoutDashboard, panel: PROJECT_OPTIONS[0]!.panel },
      { value: 'activity', label: 'Activity', icon: IconActivity, panel: PROJECT_OPTIONS[1]!.panel },
      { value: 'settings', label: 'Settings', icon: IconSettings, panel: PROJECT_OPTIONS[2]!.panel },
    ],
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
      { value: 'members', label: 'Members', panel: 'Members: who can see and edit this project.', disabled: true },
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
