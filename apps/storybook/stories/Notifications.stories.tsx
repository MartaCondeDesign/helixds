import type { Meta, StoryObj } from '@storybook/react-vite';
import type * as React from 'react';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  Card, Badge, Button, IconButton, List, SegmentedControl, Toast, toast,
} from '@helixds/react';
import type { ListOption } from '@helixds/react';
import { IconChecks, IconCheck, IconBellOff } from '@tabler/icons-react';
import { PageFrame, EmptyState } from './_shared/page-frame';

// ── Notifications: what happened in the projects you follow, newest first ──────────────────────────
// One Card per day group (page-structure.md: one Card per section, its H2 in the header). Each notification
// is a List row (the List contract: one column of related items with an avatar, a description and actions);
// its actions are real buttons, the rows themselves aren't interactive. A SegmentedControl switches the view
// (All, Unread, Mentions): a mode of what's on screen, not a section. "Mark all as read" confirms with a Toast.

type Notification = {
  id: string;
  who: string;
  title: string;
  detail: string;
  time: string;
  group: 'Today' | 'Earlier';
  unread: boolean;
  mention: boolean;
};

const NOTIFICATIONS: Notification[] = [
  { id: 'n1', who: 'Ana García',   title: 'Ana García mentioned you in Checkout',       detail: '"Can we use the danger Button for Remove item?"',     time: '10 min', group: 'Today',   unread: true,  mention: true  },
  { id: 'n2', who: 'Pau Torres',   title: 'Pau Torres updated Admin console to 2.4.0',  detail: 'Table and SidePanel now come from Helix.',            time: '1 h',    group: 'Today',   unread: true,  mention: false },
  { id: 'n3', who: 'Sara Navarro', title: 'Mobile app is at risk',                       detail: 'Helix adoption dropped from 48% to 41% this week.',  time: '3 h',    group: 'Today',   unread: false, mention: false },
  { id: 'n4', who: 'Diego Ruiz',   title: 'Diego Ruiz asked you to review Insights',    detail: 'New DateRangePicker filters on the reports page.',   time: 'Yesterday', group: 'Earlier', unread: true,  mention: true  },
  { id: 'n5', who: 'Lucía Martín', title: 'Help center was paused',                      detail: 'The team moved to the new onboarding flow.',          time: 'Mon',    group: 'Earlier', unread: false, mention: false },
];

const VIEWS = [
  { value: 'all',      label: 'All' },
  { value: 'unread',   label: 'Unread' },
  { value: 'mentions', label: 'Mentions' },
];

const SECTION_TITLE: React.CSSProperties = { margin: 0, font: 'inherit', color: 'var(--helix-color-text-neutral)' };

function NotificationsPage({ initialView = 'all', allRead = false }: { initialView?: string; allRead?: boolean }) {
  const [view, setView] = useState(initialView);
  const [items, setItems] = useState(() => NOTIFICATIONS.map(n => ({ ...n, unread: allRead ? false : n.unread })));

  const unreadCount = items.filter(n => n.unread).length;
  const markRead = (id: string) => setItems(list => list.map(n => (n.id === id ? { ...n, unread: false } : n)));
  // Never disabled: a button that turns disabled under the pointer drops keyboard focus to <body>.
  const markAllRead = () => {
    if (unreadCount === 0) { toast.info('You are up to date'); return; }
    setItems(list => list.map(n => ({ ...n, unread: false })));
    toast.success('All notifications marked as read');
  };

  const shown = items.filter(n =>
    view === 'all' || (view === 'unread' ? n.unread : n.mention),
  );

  const toOption = (n: Notification): ListOption => ({
    value: n.id,
    label: n.title,
    description: n.detail,
    avatar: { label: n.who },
    labelEnd: n.time,
    actions: n.unread ? (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
        <Badge variant="info" size="xs" label="New" />
        <IconButton variant="ghost" size="s" icon={IconCheck} label={`Mark "${n.title}" as read`} onClick={() => markRead(n.id)} />
      </span>
    ) : undefined,
  });

  const groups = (['Today', 'Earlier'] as const)
    .map(group => ({ group, rows: shown.filter(n => n.group === group) }))
    .filter(g => g.rows.length > 0);

  return (
    <PageFrame
      label="Notifications"
      description={unreadCount ? `${unreadCount} unread from the projects you follow.` : 'You are up to date with the projects you follow.'}
      actions={
        <Button variant="secondary" icon={IconChecks} onClick={markAllRead}>
          Mark all as read
        </Button>
      }
    >
      {/* Blocks (page-structure.md): the filter sits 16px above what it filters and the day Cards are 16px
          apart, spacing.m (owner 2026-12-25). */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-m)' }}>
        <div style={{ alignSelf: 'flex-start' }}>
          <SegmentedControl label="Show" options={VIEWS} value={view} onChange={setView} />
        </div>

        {groups.length === 0 ? (
          <Card>
            <EmptyState
              icon={IconBellOff}
              title={view === 'unread' ? 'No unread notifications' : 'No mentions yet'}
              description={view === 'unread' ? 'You have read everything. New activity shows up here.' : 'When someone mentions you in a project, it shows up here.'}
              action={<Button variant="secondary" onClick={() => setView('all')}>Show all notifications</Button>}
            />
          </Card>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-m)' }}>
            {groups.map(({ group, rows }) => (
              <Card key={group} header={<h2 style={SECTION_TITLE}>{group}</h2>}>
                <List label={`${group}'s notifications`} options={rows.map(toOption)} />
              </Card>
            ))}
          </div>
        )}
      </div>
      <Toast />
    </PageFrame>
  );
}

// ── Stories ──────────────────────────────────────────────────────────────────────────────────────────

const meta: Meta = {
  title: 'Pages/Notifications',
  tags: ['!autodocs'], // one page per story: a Docs page would repeat them (owner 2026-12-16)
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Notifications screen built only from Helix components: a SegmentedControl for All, Unread and Mentions, one Card per day with a List of notifications (Avatar, description, time, a New Badge and a mark as read IconButton), a Toast when everything is marked as read, and an empty state.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => <NotificationsPage />,
  parameters: {
    docs: { description: { story: 'Every notification grouped by day. Unread ones carry a New Badge and a button to mark them as read.' } },
  },
};

export const Unread: Story = {
  render: () => <NotificationsPage initialView="unread" />,
  parameters: {
    docs: { description: { story: 'Only what you have not read yet.' } },
  },
};

export const AllRead: Story = {
  render: () => <NotificationsPage initialView="unread" allRead />,
  parameters: {
    docs: { description: { story: 'Nothing unread: the empty state, with a button back to every notification.' } },
  },
};

export const MarkAllAsRead: Story = {
  tags: ['!dev'],
  render: () => <NotificationsPage initialView="unread" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: /mark all as read/i });
    await userEvent.click(button);
    await waitFor(() => expect(canvas.getByRole('heading', { name: /no unread notifications/i })).toBeVisible());
    await waitFor(() => expect(within(document.body).getByText(/all notifications marked as read/i)).toBeVisible());
  },
};
