import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { IconDotsVertical, IconFileText, IconPhoto, IconTable, IconBell, IconLock, IconWorld } from '@tabler/icons-react';
import { Badge, Button, IconButton, List, ListDoc } from '@helixds/react';
import type { ListOption } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const MEMBERS: ListOption[] = [
  {
    value: 'ana', label: 'Ana García', description: 'ana@acme.com', avatar: { src: 'avatars/ana.jpg' }, labelEnd: 'Admin',
    actions: <IconButton icon={IconDotsVertical} label="Options for Ana García" variant="ghost" size="s" />,
  },
  {
    value: 'pau', label: 'Pau Torres', description: 'pau@acme.com', avatar: { src: 'avatars/pau.jpg' }, labelEnd: 'Editor',
    actions: <IconButton icon={IconDotsVertical} label="Options for Pau Torres" variant="ghost" size="s" />,
  },
  {
    value: 'sara', label: 'Sara Navarro', description: 'sara@acme.com', avatar: {}, labelEnd: 'Viewer',
    actions: <IconButton icon={IconDotsVertical} label="Options for Sara Navarro" variant="ghost" size="s" />,
  },
];

const FILES: ListOption[] = [
  { value: 'report', label: 'Q3 report.pdf', description: '2.4 MB', icon: IconFileText, labelEnd: 'Today' },
  { value: 'logo', label: 'logo.svg', description: '12 KB', icon: IconPhoto, labelEnd: 'Yesterday' },
  { value: 'budget', label: 'Budget 2027.xlsx', description: '86 KB', icon: IconTable, labelEnd: '12 Dec' },
];

const SETTINGS: ListOption[] = [
  {
    value: 'notifications', label: 'Notifications', description: 'Email and push alerts for mentions', icon: IconBell,
    actions: <Button variant="secondary" size="s">Edit</Button>,
  },
  {
    value: 'security', label: 'Security', description: 'Two-step verification', icon: IconLock,
    actions: <Badge variant="success" label="On" />,
  },
  {
    value: 'language', label: 'Language', icon: IconWorld, labelEnd: 'English',
  },
];

const meta: Meta<typeof List> = {
  title:     'Components/List',
  component:  List,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(ListDoc),
  args: {
    options: MEMBERS,
    label: 'Members',
    className: undefined,
  },
  argTypes: {
    label: { control: 'text' },
  },
};

export default meta;
type Story = StoryObj<typeof List>;

export const Default: Story = {
  args: {},
  parameters: {
    docs: { description: { story: 'A member list: one Avatar per row (photo, or initials when there is none), the email under the name, the role at the end and an options button.' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('list', { name: 'Members' });
    await expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  },
};

export const WithIcons: Story = {
  args: { options: FILES, label: 'Files' },
  parameters: {
    docs: { description: { story: 'A file list: a decorative Tabler icon at the start, the size under the name and the date at the end.' } },
  },
};

export const WithActions: Story = {
  args: { options: SETTINGS, label: 'Settings' },
  parameters: {
    docs: { description: { story: 'A settings list: the actions slot holds a Button or a Badge; a row can also end with plain text.' } },
  },
};

export const LabelOnly: Story = {
  args: {
    options: [
      { value: 'one', label: 'First item' },
      { value: 'two', label: 'Second item' },
      { value: 'three', label: 'Third item' },
    ],
    label: 'Items',
  },
  parameters: {
    docs: { description: { story: 'The simplest row: only its label, rows separated by a border, the last one without it.' } },
  },
};
