import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stack, StackDoc, Button, Input, Chip } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const meta: Meta<typeof Stack> = {
  title:     'Layout/Stack',
  component:  Stack,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(StackDoc),
  args: {
    orientation: 'vertical',
    gap: 'm',
    align: 'stretch',
    wrap: false,
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
    gap:         { control: 'select', options: ['3xs', '2xs', 'xs', 's', 'm', 'l', 'xl'] },
    align:       { control: 'inline-radio', options: ['start', 'center', 'end', 'stretch'] },
    wrap:        { control: 'boolean' },
    children:    { control: false },
  },
};

export default meta;
type Story = StoryObj<typeof Stack>;

export const Default: Story = {
  render: (args) => (
    <Stack {...args}>
      <Input label="Full name" />
      <Input label="Email" type="email" />
      <Input label="Company" />
    </Stack>
  ),
  parameters: {
    docs: { description: { story: 'The fields of a form, 16px apart (gap m, the default): the distance form-field-spacing.md sets between fields.' } },
  },
};

export const Horizontal: Story = {
  args: { orientation: 'horizontal', gap: '2xs', align: 'center' },
  render: (args) => (
    <Stack {...args}>
      <Button variant="secondary">Cancel</Button>
      <Button variant="primary">Save</Button>
    </Stack>
  ),
  parameters: {
    docs: { description: { story: 'A group of buttons, 4px apart (gap 2xs, group-spacing.md).' } },
  },
};

export const Wrap: Story = {
  args: { orientation: 'horizontal', gap: '2xs', wrap: true, align: 'center' },
  render: (args) => (
    <div style={{ maxWidth: '20rem' }}>
      <Stack {...args}>
        {['Design', 'Engineering', 'Marketing', 'Sales', 'Support', 'Finance', 'Legal'].map(label => (
          <Chip key={label} label={label} />
        ))}
      </Stack>
    </div>
  ),
  parameters: {
    docs: { description: { story: 'A row of chips that wraps onto the next line, with the same 4px between lines.' } },
  },
};

export const Nested: Story = {
  render: (args) => (
    <Stack {...args}>
      <Input label="Full name" />
      <Input label="Email" type="email" />
      <Stack orientation="horizontal" gap="2xs" align="center">
        <Button variant="secondary">Cancel</Button>
        <Button variant="primary">Save</Button>
      </Stack>
    </Stack>
  ),
  parameters: {
    docs: { description: { story: 'A form: a vertical Stack for the fields, with a horizontal Stack inside for its buttons.' } },
  },
};

export const Gaps: Story = {
  argTypes: { gap: { control: false }, orientation: { control: false }, align: { control: false } }, // every gap is drawn below, each row horizontal
  render: (args) => (
    <Stack gap="l">
      {(['3xs', '2xs', 'xs', 's', 'm', 'l', 'xl'] as const).map(gap => (
        <Stack key={gap} {...args} orientation="horizontal" gap={gap} align="center">
          <Button variant="secondary">{`gap ${gap}`}</Button>
          <Button variant="secondary">Next</Button>
        </Stack>
      ))}
    </Stack>
  ),
  parameters: {
    docs: { description: { story: 'Every value of gap, from the semantic spacing scale: 2, 4, 8, 12, 16, 24 and 32px.' } },
  },
};
