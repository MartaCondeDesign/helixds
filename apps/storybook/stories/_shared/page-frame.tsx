// The frame every Pages/ screen shares (.ai/maps/patterns/page-structure.md): AppShell with the SideNav on the
// left, the PageHeader with the page's icons on its row, no TopBar. Not a story file: page stories import it.
import type * as React from 'react';
import { AppShell, SideNav, NavItem, PageHeader, Avatar, Icon, IconButton } from '@helixds/react';
import type { HelixIconComponent } from '@helixds/react';
import {
  IconBolt, IconBell, IconHelp, IconDots,
  IconLayoutDashboard, IconFolders, IconComponents, IconPalette, IconUsers, IconCode, IconSettings,
} from '@tabler/icons-react';

export const PAGE_NAV = [
  { icon: IconLayoutDashboard, label: 'Dashboard',  href: '#' },
  { icon: IconFolders,         label: 'Projects',   href: '#' },
  { icon: IconComponents,      label: 'Components', href: '#' },
  { icon: IconPalette,         label: 'Tokens',     href: '#' },
  { icon: IconUsers,           label: 'Team',       href: '#' },
  { icon: IconCode,            label: 'AI Context', href: '#' },
  { icon: IconSettings,        label: 'Settings',   href: '#' },
];

// 14px, Helix's base text size (owner 2026-12-25), for the brand and the signed-in name.
const NAV_TEXT: React.CSSProperties = {
  fontSize:   'var(--helix-textStyle-body-m-semibold-fontSize)',
  fontWeight: 'var(--helix-textStyle-body-m-semibold-fontWeight)',
  color:      'var(--helix-color-text-neutral)',
};

export function PageFrame({
  current, label, description, actions, onNotifications, children,
}: {
  /** The SideNav item this page is (one of PAGE_NAV's labels), or none. */
  current?: string;
  label: string;
  description?: string;
  /** Page actions shown before the notification and help icons, on the title's row. */
  actions?: React.ReactNode;
  /** The bell's action. Without it the bell does nothing (a page preview). */
  onNotifications?: () => void;
  children: React.ReactNode;
}) {
  return (
    <AppShell
      sidenav={
        <SideNav
          brand={
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
              <Icon icon={IconBolt} size={20} color="var(--helix-color-icon-primary)" />
              <span style={NAV_TEXT}>Helix DS</span>
            </div>
          }
          footer={
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
              <Avatar label="Marta Conde" />
              <span style={{ ...NAV_TEXT, flex: 1, minWidth: 0, fontWeight: 'var(--helix-textStyle-body-m-medium-fontWeight)' }}>
                Marta Conde
              </span>
              <IconButton variant="ghost" size="s" icon={IconDots} label="Account menu" />
            </div>
          }
        >
          {PAGE_NAV.map(item => <NavItem key={item.label} {...item} current={item.label === current} />)}
        </SideNav>
      }
    >
      {/* max-width is a manual value, never a token (owner 2026-12-20, ADR-002). */}
      <div style={{ maxWidth: 1080, display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-l)' }}>
        <PageHeader
          label={label}
          description={description}
          actions={
            <>
              {actions}
              <IconButton variant="ghost" size="m" icon={IconBell} label="Notifications" onClick={onNotifications} />
              <IconButton variant="ghost" size="m" icon={IconHelp} label="Help" />
            </>
          }
        />
        {children}
      </div>
    </AppShell>
  );
}

// Empty state (.ai/maps/patterns/empty-state.md), its title an h2: it stands in for the page's content under the h1. with the page type scale: title heading.l.bold (18px), description 14px.
export function EmptyState({
  icon, title, description, action,
}: { icon: HelixIconComponent; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div
      data-helix-pattern="empty-state"
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
        gap: 'var(--helix-spacing-m)', padding: 'var(--helix-spacing-xl) var(--helix-spacing-m)',
      }}
    >
      <Icon icon={icon} size={40} color="var(--helix-color-icon-neutral-light)" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-xs)', maxWidth: 320 }}>
        <h2 style={{
          margin: 0,
          fontSize:   'var(--helix-textStyle-heading-l-bold-fontSize)',
          fontWeight: 'var(--helix-textStyle-heading-l-bold-fontWeight)',
          lineHeight: 'var(--helix-textStyle-heading-l-bold-lineHeight)',
          color: 'var(--helix-color-text-neutral)',
        }}>
          {title}
        </h2>
        {description && <p style={BODY_LIGHT}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

// 14px secondary text: page and section descriptions (page-structure.md).
export const BODY_LIGHT: React.CSSProperties = {
  margin: 0,
  fontSize:   'var(--helix-textStyle-body-m-regular-fontSize)',
  fontWeight: 'var(--helix-textStyle-body-m-regular-fontWeight)',
  lineHeight: 'var(--helix-textStyle-body-m-regular-lineHeight)',
  color: 'var(--helix-color-text-neutral-light)',
};

export const VISUALLY_HIDDEN: React.CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
};
