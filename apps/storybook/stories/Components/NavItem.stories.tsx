import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { IconLayoutDashboard, IconUsers, IconSettings } from '@tabler/icons-react';
import { NavItem, NavItemDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';
import { mapped } from '../_shared/mapped-arg';

const meta: Meta<typeof NavItem> = {
  title:     'Components/NavItem',
  component:  NavItem,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(NavItemDoc),
  // Figma's order: the props that are Figma variants first, then the rest (each group in code order)
  args: {
    current: false,
    label: 'Dashboard',
    href: '#',
    icon: mapped('LayoutDashboard'),
  },
  argTypes: {
    // icon takes the Tabler component itself — the control picks one by name
    icon: {
      control: 'select',
      options: ['none', 'LayoutDashboard', 'Users', 'Settings'],
      mapping: { none: undefined, LayoutDashboard: IconLayoutDashboard, Users: IconUsers, Settings: IconSettings },
    },
    label: { control: 'text' },
    href:  { control: 'text' },
    current: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof NavItem>;

export const Default: Story = { args: {} };

export const Current: Story = { args: { current: true } };

export const NavList: Story = {
  // The story fixes each item's label, icon and which one is current — href applies to all three
  argTypes: { label: { control: false }, icon: { control: false }, current: { control: false } },
  render: ({ href }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-3xs)', width: 200 }}>
      <NavItem label="Dashboard" href={href} icon={IconLayoutDashboard} />
      <NavItem label="Team" href={href} icon={IconUsers} current />
      <NavItem label="Settings" href={href} icon={IconSettings} />
    </div>
  ),
};

// Hidden from the sidebar and Docs (!dev, !autodocs) but still run by the test-runner — it's the
// keyboard play test ADR-005 › Status's "Keyboard" criterion reads.
export const KeyboardActivation: Story = {
  tags: ['!dev', '!autodocs'],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-3xs)', width: 200 }}>
      <NavItem label="Dashboard" href="#dashboard" icon={IconLayoutDashboard} />
      <NavItem label="Team" href="#team" icon={IconUsers} current />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dashboard = canvas.getByRole('link', { name: 'Dashboard' });
    const team = canvas.getByRole('link', { name: 'Team' });
    // Record activation without actually navigating the preview iframe
    const onActivate = fn((e: Event) => e.preventDefault());
    team.addEventListener('click', onActivate);

    // Tab moves through the items in order
    await userEvent.tab();
    await expect(dashboard).toHaveFocus();
    await userEvent.tab();
    await expect(team).toHaveFocus();

    // Enter activates the focused link
    await userEvent.keyboard('{Enter}');
    await expect(onActivate).toHaveBeenCalledTimes(1);
    team.removeEventListener('click', onActivate);
  },
  parameters: {
    controls: { disable: true },
    docs: { description: { story: 'Keyboard test (contract `a11y.keyboardNav`): Tab moves between items, Enter follows the focused link.' } },
  },
};
