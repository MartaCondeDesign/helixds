import type { Meta, StoryObj } from '@storybook/react-vite';
import type * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  AppShell, SideNav, NavItem, TopBar, PageHeader, Avatar, Icon,
  Tabs, FileInput, Input, Select, Switch, SegmentedControl, Modal, Toast, toast,
  Button, IconButton,
} from '@helixds/react';
import {
  IconBolt, IconBell, IconHelp, IconSearch, IconUser, IconLock, IconMail,
  IconTrash, IconDots,
} from '@tabler/icons-react';
import { NAV_ITEMS } from './fixtures/dashboard.fixture';

// ── Account settings: a real settings screen built only from Helix components ─────────────────────
// Three sections behind Tabs (the Tabs contract: sections of one page, not routes). Profile and Security
// are <form>s that follow .ai/maps/patterns/form-validation.md: a failed submit focuses the first invalid
// field, the success is a Toast (the form stays on screen). Notification Switches take effect at once (the
// Switch contract), so they have no save button. Deleting the account blocks the page: Modal.

const SETTINGS_NAV = NAV_ITEMS.map(item => ({ ...item, current: item.label === 'Settings' }));

const TABS = [
  { value: 'profile',       label: 'Profile',       icon: IconUser },
  { value: 'notifications', label: 'Notifications', icon: IconBell },
  { value: 'security',      label: 'Security',      icon: IconLock },
];

const ROLES = [
  { value: 'designer', label: 'Designer' },
  { value: 'engineer', label: 'Engineer' },
  { value: 'ds',       label: 'Design system specialist' },
  { value: 'pm',       label: 'Product manager' },
];

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'ca', label: 'Català' },
];

const THEMES = [
  { value: 'light',  label: 'Light'  },
  { value: 'dark',   label: 'Dark'   },
  { value: 'system', label: 'System' },
];


// Text styles come from semantic.textStyle.* (one family per role), never a raw size or weight.
const SECTION_TITLE: React.CSSProperties = {
  margin: 0,
  fontFamily:    'var(--helix-textStyle-heading-m-bold-fontFamily)',
  fontSize:      'var(--helix-textStyle-heading-m-bold-fontSize)',
  fontWeight:    'var(--helix-textStyle-heading-m-bold-fontWeight)',
  lineHeight:    'var(--helix-textStyle-heading-m-bold-lineHeight)',
  letterSpacing: 'var(--helix-textStyle-heading-m-bold-letterSpacing)',
  color: 'var(--helix-color-text-neutral)',
};

const BODY_LIGHT: React.CSSProperties = {
  margin: 0,
  fontSize:   'var(--helix-textStyle-body-s-regular-fontSize)',
  fontWeight: 'var(--helix-textStyle-body-s-regular-fontWeight)',
  lineHeight: 'var(--helix-textStyle-body-s-regular-lineHeight)',
  color: 'var(--helix-color-text-neutral-light)',
};

const FIELD_LABEL: React.CSSProperties = {
  fontFamily: 'var(--helix-textStyle-body-m-medium-fontFamily)',
  fontSize:   'var(--helix-textStyle-body-m-medium-fontSize)',
  fontWeight: 'var(--helix-textStyle-body-m-medium-fontWeight)',
  lineHeight: 'var(--helix-textStyle-body-m-medium-lineHeight)',
  color: 'var(--helix-color-text-neutral)',
};

const STACK: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-l)' };
const ROW_END: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: 'var(--helix-spacing-xs)' };

// Sections are not Cards (owner 2026-12-25, a Stripe-like settings page): the title sits on the page,
// above its content, and a thin line separates one section from the next.
function Section({ title, description, first = false, children }: { title: string; description?: string; first?: boolean; children: React.ReactNode }) {
  return (
    <section
      aria-label={title}
      style={{
        display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-m)',
        // The first section sits right under the tab row's own line: no second line.
        ...(first ? {} : {
          paddingTop: 'var(--helix-spacing-l)',
          borderTop: 'var(--helix-borderWidth-thin) solid var(--helix-color-border-neutral-light)',
        }),
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-3xs)' }}>
        <h2 style={SECTION_TITLE}>{title}</h2>
        {description && <p style={BODY_LIGHT}>{description}</p>}
      </div>
      {children}
    </section>
  );
}

function focusFirstInvalid(form: HTMLFormElement | null) {
  // form-validation rule 1: focus goes to the first invalid field, never stays on the submit button.
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}

// ── Profile ──────────────────────────────────────────────────────────────────────────────────────────

function ProfileSection() {
  const [form, setForm] = useState({ name: 'Marta Conde', email: 'marta@company.com', role: 'ds', language: 'en', theme: 'system' });
  const [photo, setPhoto] = useState<string | undefined>();
  const [photoError, setPhotoError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // The preview URL is revoked when it's replaced or the section unmounts.
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  function set(key: keyof typeof form, value: string) {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(e => { const n = { ...e }; delete n[key]; return n; });
  }

  function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Choose an image file (PNG, JPG or GIF)');
      return;
    }
    setPhotoError('');
    setPhoto(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Full name is required';
    if (!form.email.includes('@')) next.email = 'Enter a valid email address';
    if (Object.keys(next).length > 0) {
      setErrors(next);
      focusFirstInvalid(formRef.current);
      return;
    }
    setSaving(true);
    await new Promise(r => setTimeout(r, 900));
    setSaving(false);
    // form-validation rule 4: the form stays on screen, so the success is a Toast (an aria-live region).
    toast.success('Profile saved', 'Your changes are visible to your team.');
  }

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} aria-label="Profile" style={STACK}>
      <Section first title="Photo" description="Shown next to your name across the workspace.">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-l)', flexWrap: 'wrap' }}>
          <Avatar label={form.name || 'Your photo'} size="l" {...(photo ? { src: photo } : {})} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <FileInput
              label="Profile photo"
              accept="image/*"
              buttonLabel="Upload photo"
              placeholder="No photo chosen"
              description="PNG, JPG or GIF. A square image looks best."
              invalid={Boolean(photoError)}
              errorMessage={photoError}
              fullWidth
              onChange={handlePhoto}
            />
          </div>
        </div>
      </Section>

      <Section title="Personal details">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
          <Input
            label="Full name"
            required
            fullWidth
            icon={IconUser}
            value={form.name}
            onChange={e => set('name', e.target.value)}
            invalid={Boolean(errors.name)}
            errorMessage={errors.name ?? ''}
          />
          <Input
            label="Email"
            type="email"
            required
            fullWidth
            icon={IconMail}
            value={form.email}
            onChange={e => set('email', e.target.value)}
            invalid={Boolean(errors.email)}
            errorMessage={errors.email ?? ''}
          />
          <Select label="Role" fullWidth options={ROLES} value={form.role} onChange={v => set('role', v)} />
        </div>
      </Section>

      <Section title="Preferences">
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'var(--helix-spacing-l)', flexWrap: 'wrap' }}>
          <Select label="Language" options={LANGUAGES} value={form.language} onChange={v => set('language', v)} />
          {/* SegmentedControl has no visible legend (its label is the aria-label): the visible one copies the
              form label's text style, so it reads like Language next to it. aria-hidden: no double reading. */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-xs)' }}>
            <span aria-hidden="true" style={FIELD_LABEL}>Theme</span>
            <SegmentedControl
              label="Theme"
              options={THEMES}
              value={form.theme}
              onChange={v => set('theme', v)}
            />
          </div>
        </div>
      </Section>

      <div style={ROW_END}>
        <Button type="submit" variant="primary" isLoading={saving}>Save changes</Button>
      </div>
    </form>
  );
}

// ── Notifications ────────────────────────────────────────────────────────────────────────────────────

const NOTIFICATION_GROUPS = [
  {
    title: 'Email',
    description: 'Sent to marta@company.com.',
    items: [
      { name: 'mentions', label: 'Mentions',          description: 'Someone mentions you in a comment.', on: true },
      { name: 'reviews',  label: 'Review requests',   description: 'A component waits on your review.',   on: true },
      { name: 'digest',   label: 'Weekly digest',     description: 'A summary of what changed in the system.', on: false },
    ],
  },
  {
    title: 'In the app',
    description: 'Shown in the bell at the top of every page.',
    items: [
      { name: 'releases', label: 'New releases',      description: 'A package of the system is published.', on: true },
      { name: 'status',   label: 'Status changes',    description: 'A component moves to beta or stable.',  on: false },
    ],
  },
];

function NotificationsSection() {
  return (
    <div style={STACK}>
      {NOTIFICATION_GROUPS.map(group => (
        <Section key={group.title} first={group === NOTIFICATION_GROUPS[0]} title={group.title} description={group.description}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-m)' }}>
            {group.items.map(item => (
              <Switch key={item.name} name={item.name} label={item.label} description={item.description} defaultChecked={item.on} />
            ))}
          </div>
        </Section>
      ))}
    </div>
  );
}

// ── Security ─────────────────────────────────────────────────────────────────────────────────────────

function SecuritySection() {
  const [pw, setPw] = useState({ current: '', next: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function set(key: keyof typeof pw, value: string) {
    setPw(p => ({ ...p, [key]: value }));
    setErrors(e => { const n = { ...e }; delete n[key]; return n; });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!pw.current) next.current = 'Enter your current password';
    if (pw.next.length < 8) next.next = 'Use at least 8 characters';
    if (Object.keys(next).length > 0) {
      setErrors(next);
      focusFirstInvalid(formRef.current);
      return;
    }
    setSaving(true);
    await new Promise(r => setTimeout(r, 900));
    setSaving(false);
    setPw({ current: '', next: '' });
    toast.success('Password updated');
  }

  return (
    <div style={STACK}>
      <form ref={formRef} noValidate onSubmit={handleSubmit} aria-label="Change password">
        <Section first title="Password" description="Use at least 8 characters. You stay signed in on this device.">
          <div style={STACK}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--helix-spacing-m)' }}>
              <Input
                label="Current password"
                type="password"
                autoComplete="current-password"
                required
                fullWidth
                value={pw.current}
                onChange={e => set('current', e.target.value)}
                invalid={Boolean(errors.current)}
                errorMessage={errors.current ?? ''}
              />
              <Input
                label="New password"
                type="password"
                autoComplete="new-password"
                required
                fullWidth
                value={pw.next}
                onChange={e => set('next', e.target.value)}
                invalid={Boolean(errors.next)}
                errorMessage={errors.next ?? ''}
              />
            </div>
            <div style={ROW_END}>
              <Button type="submit" variant="primary" isLoading={saving}>Update password</Button>
            </div>
          </div>
        </Section>
      </form>

      <Section title="Delete account" description="Removes your profile and your access to every workspace. This can't be undone.">
        <div style={ROW_END}>
          <Button variant="danger" icon={IconTrash} onClick={() => setConfirmDelete(true)}>Delete account</Button>
        </div>
      </Section>

      <Modal
        label="Delete your account?"
        expanded={confirmDelete}
        onDismiss={() => setConfirmDelete(false)}
        primaryActionLabel="Delete account"
        onPrimaryAction={() => { setConfirmDelete(false); toast.info('Account deletion requested', 'We sent a confirmation link to your email.'); }}
        secondaryActionLabel="Cancel"
        onSecondaryAction={() => setConfirmDelete(false)}
      >
        <p style={{ ...BODY_LIGHT, fontSize: 'var(--helix-textStyle-body-m-regular-fontSize)', lineHeight: 'var(--helix-textStyle-body-m-regular-lineHeight)' }}>
          Your profile, comments and review history will be removed from every workspace. Components you built stay
          in the system.
        </p>
      </Modal>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────────────────────────────

function AccountSettingsPage({ initialTab = 'profile' }: { initialTab?: string }) {
  const [tab, setTab] = useState(initialTab);

  return (
    <AppShell
      sidenav={
        <SideNav
          brand={
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
              <Icon icon={IconBolt} size={20} color="var(--helix-color-icon-primary)" />
              <span style={{
                fontSize:   'var(--helix-textStyle-body-m-semibold-fontSize)',
                fontWeight: 'var(--helix-textStyle-body-m-semibold-fontWeight)',
                color: 'var(--helix-color-text-neutral)',
              }}>
                Helix DS
              </span>
            </div>
          }
          footer={
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
              <Avatar label="Marta Conde" />
              <span style={{
                flex: 1, minWidth: 0,
                fontSize:   'var(--helix-textStyle-body-s-medium-fontSize)',
                fontWeight: 'var(--helix-textStyle-body-s-medium-fontWeight)',
                color: 'var(--helix-color-text-neutral)',
              }}>
                Marta Conde
              </span>
              <IconButton variant="ghost" size="s" icon={IconDots} label="Account menu" />
            </div>
          }
        >
          {SETTINGS_NAV.map(item => <NavItem key={item.label} {...item} />)}
        </SideNav>
      }
      topbar={
        <TopBar
          start={<Input label="Search" hideLabel icon={IconSearch} placeholder="Search settings…" />}
          end={
            <>
              <IconButton variant="ghost" size="m" icon={IconBell} label="Notifications" />
              <IconButton variant="ghost" size="m" icon={IconHelp} label="Help" />
            </>
          }
        />
      }
    >
      {/* max-width is a manual value, never a token (owner 2026-12-20, ADR-002). */}
      <div style={{ maxWidth: 880, display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-l)' }}>
        <PageHeader label="Account settings" description="Your profile, how we reach you and how you sign in." />
        <Tabs label="Settings sections" options={TABS} value={tab} onChange={setTab}>
          <div style={{ paddingTop: 'var(--helix-spacing-l)' }}>
            {tab === 'profile'       && <ProfileSection />}
            {tab === 'notifications' && <NotificationsSection />}
            {tab === 'security'      && <SecuritySection />}
          </div>
        </Tabs>
      </div>
      <Toast />
    </AppShell>
  );
}

// ── Stories ──────────────────────────────────────────────────────────────────────────────────────────

const meta: Meta = {
  title: 'Pages/Account Settings',
  tags: ['!autodocs'], // one page per story: a Docs page would repeat them (owner 2026-12-16)
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Account settings screen built only from Helix components: Tabs for the three sections, FileInput with an Avatar preview, Input, Select, SegmentedControl, Switch, Modal and Toast, inside AppShell. Sections are titled blocks on the page, separated by a line (no Cards).',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Profile: Story = {
  render: () => <AccountSettingsPage />,
  parameters: {
    docs: { description: { story: 'Photo (FileInput with an Avatar preview), personal details and preferences (Select, SegmentedControl). Saving shows a Toast; an empty name focuses that field.' } },
  },
};

export const Notifications: Story = {
  render: () => <AccountSettingsPage initialTab="notifications" />,
  parameters: {
    docs: { description: { story: 'Switches grouped by channel. Each one takes effect at once (the Switch contract), so the section has no save button.' } },
  },
};

export const Security: Story = {
  render: () => <AccountSettingsPage initialTab="security" />,
  parameters: {
    docs: { description: { story: 'Change the password (a form that validates on submit) and delete the account behind a Modal that blocks the page until you choose.' } },
  },
};

export const FailedSave: Story = {
  render: () => <AccountSettingsPage />,
  parameters: {
    docs: { description: { story: 'Clearing the name and saving: focus moves to the Full name field, which reads its error (.ai/maps/patterns/form-validation.md rule 1).' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByLabelText(/full name/i);
    await userEvent.clear(name);
    await userEvent.click(canvas.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(name).toHaveFocus());
    await expect(name).toHaveAttribute('aria-invalid', 'true');
  },
};
