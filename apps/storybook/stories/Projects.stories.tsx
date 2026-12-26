import type { Meta, StoryObj } from '@storybook/react-vite';
import type * as React from 'react';
import { useMemo, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  Card, Avatar, AvatarGroup, Badge, Button, IconButton, Input, Select, List, SidePanel,
  Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell,
} from '@helixds/react';
import type { BadgeVariant } from '@helixds/react';
import {
  IconPlus, IconSearch, IconChevronRight, IconFolderSearch, IconBrandFigma, IconBook,
  IconComponents,
} from '@tabler/icons-react';
import { PageFrame, EmptyState, BODY_LIGHT, VISUALLY_HIDDEN } from './_shared/page-frame';

// ── Projects: every product that uses Helix, in a Table with a search and a status filter ───────────
// A row's details open in a SidePanel (the SidePanel contract: details you read next to the list, the page
// stays visible), never a Modal. The rows aren't clickable: each one has a real IconButton that opens it,
// so the Table keeps its native semantics and the keyboard reaches every row (Table contract).

type Status = 'On track' | 'At risk' | 'Paused';

type Project = {
  id: string;
  name: string;
  summary: string;
  owner: string;
  team: string[];
  status: Status;
  adoption: number;   // % of the product's UI built with Helix components
  components: string[];
  version: string;
  updated: string;
};

const PROJECTS: Project[] = [
  { id: 'checkout', name: 'Checkout',        summary: 'Cart, payment and order confirmation for the web store.', owner: 'Ana García',    team: ['Ana García', 'Pau Torres', 'Lucía Martín'],             status: 'On track', adoption: 92, components: ['Button', 'Input', 'Select', 'Modal', 'Toast'],         version: '2.4.0', updated: 'Today' },
  { id: 'admin',    name: 'Admin console',   summary: 'Internal tool to manage accounts, plans and invoices.',  owner: 'Pau Torres',    team: ['Pau Torres', 'Sara Navarro'],                           status: 'On track', adoption: 78, components: ['Table', 'SidePanel', 'Badge', 'Menu'],                   version: '2.3.1', updated: 'Yesterday' },
  { id: 'mobile',   name: 'Mobile app',      summary: 'iOS and Android app built with React Native Web.',       owner: 'Sara Navarro',  team: ['Sara Navarro', 'Diego Ruiz', 'Ana García', 'Pau Torres'], status: 'At risk',  adoption: 41, components: ['Button', 'Tabs', 'List'],                               version: '2.1.0', updated: '3 days ago' },
  { id: 'insights', name: 'Insights',        summary: 'Dashboards and reports for customer success teams.',     owner: 'Diego Ruiz',    team: ['Diego Ruiz', 'Lucía Martín'],                           status: 'On track', adoption: 85, components: ['Chart', 'Card', 'SegmentedControl', 'DateRangePicker'], version: '2.4.0', updated: '4 days ago' },
  { id: 'help',     name: 'Help center',     summary: 'Public help articles, search and contact forms.',         owner: 'Lucía Martín',  team: ['Lucía Martín'],                                         status: 'Paused',   adoption: 23, components: ['Input', 'Accordion'],                                   version: '1.8.2', updated: 'Last month' },
  { id: 'onboard',  name: 'Onboarding',      summary: 'Sign-up, workspace setup and the first-run checklist.',   owner: 'Ana García',    team: ['Ana García', 'Diego Ruiz'],                             status: 'At risk',  adoption: 56, components: ['Input', 'Checkbox', 'Button', 'Alert'],                 version: '2.2.0', updated: 'Last week' },
];

const STATUS_VARIANT: Record<Status, BadgeVariant> = {
  'On track': 'success',
  'At risk':  'warning',
  'Paused':   'neutral',
};

const STATUS_OPTIONS = [
  { value: 'all',      label: 'All statuses' },
  { value: 'On track', label: 'On track' },
  { value: 'At risk',  label: 'At risk' },
  { value: 'Paused',   label: 'Paused' },
];

// Key/value details of one record: a description list (the Table contract sends single-record details here).
const DL: React.CSSProperties = {
  margin: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr',
  columnGap: 'var(--helix-spacing-l)', rowGap: 'var(--helix-spacing-s)',
};
const DT: React.CSSProperties = { ...BODY_LIGHT };
const DD: React.CSSProperties = {
  margin: 0,
  fontSize:   'var(--helix-textStyle-body-m-medium-fontSize)',
  fontWeight: 'var(--helix-textStyle-body-m-medium-fontWeight)',
  lineHeight: 'var(--helix-textStyle-body-m-medium-lineHeight)',
  color: 'var(--helix-color-text-neutral)',
};
const SUBTITLE: React.CSSProperties = {
  margin: 0,
  fontSize:   'var(--helix-textStyle-heading-m-bold-fontSize)',
  fontWeight: 'var(--helix-textStyle-heading-m-bold-fontWeight)',
  lineHeight: 'var(--helix-textStyle-heading-m-bold-lineHeight)',
  color: 'var(--helix-color-text-neutral)',
};
const NAME: React.CSSProperties = { ...DD };
const COUNT: React.CSSProperties = { ...BODY_LIGHT, marginLeft: 'auto' };

function ProjectDetails({ project }: { project: Project }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-l)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)', alignItems: 'flex-start' }}>
        <Badge variant={STATUS_VARIANT[project.status]} label={project.status} />
        <p style={BODY_LIGHT}>{project.summary}</p>
      </div>
      <dl style={DL}>
        <dt style={DT}>Owner</dt>
        <dd style={DD}>{project.owner}</dd>
        <dt style={DT}>Helix adoption</dt>
        <dd style={DD}>{project.adoption}%</dd>
        <dt style={DT}>Helix version</dt>
        <dd style={DD}>{project.version}</dd>
        <dt style={DT}>Updated</dt>
        <dd style={DD}>{project.updated}</dd>
      </dl>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-s)' }}>
        <h3 style={SUBTITLE}>Team</h3>
        <AvatarGroup avatars={project.team.map(label => ({ label }))} maxVisible={4} />
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-xs)' }}>
        <h3 style={SUBTITLE}>Components used</h3>
        <List
          label={`Components used in ${project.name}`}
          options={project.components.map(name => ({ value: name, label: name, icon: IconComponents }))}
        />
      </section>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--helix-spacing-s)' }}>
        <Button variant="secondary" icon={IconBrandFigma}>Open in Figma</Button>
        <Button variant="ghost" icon={IconBook}>View docs</Button>
      </div>
    </div>
  );
}

function ProjectsPage({ initialProject, initialQuery = '' }: { initialProject?: string; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState('all');
  const [openId, setOpenId] = useState<string | undefined>(initialProject);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROJECTS.filter(p =>
      (status === 'all' || p.status === status) &&
      (!q || p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q)),
    );
  }, [query, status]);

  const open = PROJECTS.find(p => p.id === openId);
  const clear = () => { setQuery(''); setStatus('all'); };

  return (
    <PageFrame
      current="Projects"
      label="Projects"
      description="Every product built with Helix, who owns it and how much of it uses the system."
      actions={<Button icon={IconPlus}>New project</Button>}
    >
      {/* Blocks (page-structure.md): the filter row sits 16px above the table it filters, spacing.m. */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--helix-spacing-m)' }}>
        {/* Search + filter (.ai/maps/patterns/search-filter.md): fields at most 320px wide (page-structure.md). */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--helix-spacing-s)' }}>
          <div style={{ width: 320, maxWidth: '100%' }}>
            <Input
              label="Search projects"
              hideLabel
              type="search"
              icon={IconSearch}
              placeholder="Search by project or owner"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <div style={{ width: 200 }}>
            <Select label="Status" hideLabel options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          </div>
          <span style={COUNT} aria-live="polite">{rows.length} of {PROJECTS.length} projects</span>
        </div>

        <Card padding="none">
          {rows.length === 0 ? (
            <EmptyState
              icon={IconFolderSearch}
              title="No projects match"
              description="Try another name or owner, or show every status."
              action={<Button variant="secondary" onClick={clear}>Clear filters</Button>}
            />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Project</TableHeaderCell>
                  <TableHeaderCell>Owner</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Adoption</TableHeaderCell>
                  <TableHeaderCell>Updated</TableHeaderCell>
                  <TableHeaderCell><span style={VISUALLY_HIDDEN}>Details</span></TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map(p => (
                  <TableRow key={p.id}>
                    <TableCell><span style={NAME}>{p.name}</span></TableCell>
                    <TableCell>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
                        <Avatar label={p.owner} size="s" />
                        {p.owner}
                      </span>
                    </TableCell>
                    <TableCell><Badge variant={STATUS_VARIANT[p.status]} label={p.status} /></TableCell>
                    <TableCell>{p.adoption}%</TableCell>
                    <TableCell>{p.updated}</TableCell>
                    <TableCell>
                      <IconButton
                        variant="ghost"
                        size="s"
                        icon={IconChevronRight}
                        label={`Open ${p.name}`}
                        aria-haspopup="dialog"
                        onClick={() => setOpenId(p.id)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      <SidePanel label={open?.name ?? 'Project'} expanded={!!open} onDismiss={() => setOpenId(undefined)}>
        {open && <ProjectDetails project={open} />}
      </SidePanel>
    </PageFrame>
  );
}

// ── Stories ──────────────────────────────────────────────────────────────────────────────────────────

const meta: Meta = {
  title: 'Pages/Projects',
  tags: ['!autodocs'], // one page per story: a Docs page would repeat them (owner 2026-12-16)
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Projects screen built only from Helix components: a search Input and a status Select over a Table in a Card, each row opening its details in a SidePanel (description list, AvatarGroup, List), and an empty state when nothing matches.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => <ProjectsPage />,
  parameters: {
    docs: { description: { story: 'Every project with its owner, status and Helix adoption. Search by project or owner, or filter by status.' } },
  },
};

export const Details: Story = {
  render: () => <ProjectsPage initialProject="checkout" />,
  parameters: {
    docs: { description: { story: "One project's details in a SidePanel: status, owner, adoption, team and the Helix components it uses. The table stays visible behind it." } },
  },
};

export const NoResults: Story = {
  render: () => <ProjectsPage initialQuery="billing" />,
  parameters: {
    docs: { description: { story: 'A search with no match shows the empty state, with a button that clears the filters.' } },
  },
};

export const OpenAndClose: Story = {
  tags: ['!dev'],
  render: () => <ProjectsPage />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('searchbox', { name: /search projects/i }), 'admin');
    await waitFor(() => expect(canvas.getAllByRole('row')).toHaveLength(2)); // header + Admin console
    const opener = canvas.getByRole('button', { name: /open admin console/i });
    await userEvent.click(opener);
    const panel = await within(document.body).findByRole('dialog', { name: /admin console/i });
    await waitFor(() => expect(panel).toBeVisible()); // after its open transition
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(opener).toHaveFocus());
  },
};
