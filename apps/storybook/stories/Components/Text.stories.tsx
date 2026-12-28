import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text, TextDoc, Stack, Input, Button } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const VARIANTS = ['display-6xl-bold', 'display-5xl-bold', 'heading-4xl-bold', 'heading-3xl-bold', 'heading-2xl-bold', 'heading-xl-bold', 'heading-l-bold', 'heading-m-bold', 'body-l-regular', 'body-l-medium', 'body-m-regular', 'body-m-medium', 'body-m-semibold', 'body-s-regular', 'body-s-medium', 'caption-regular', 'caption-semibold', 'label-uppercase', 'code-regular'] as const;
const COLORS = ['neutral', 'neutral-light', 'primary', 'danger', 'success', 'warning', 'info', 'disabled', 'inverse'] as const;

const meta: Meta<typeof Text> = {
  title:     'Components/Text',
  component:  Text,
  tags:      ['autodocs'],
  parameters: createComponentDocsParameters(TextDoc),
  args: {
    children: 'The quick brown fox jumps over the lazy dog',
    variant: 'body-m-regular',
    as: 'p',
    color: 'neutral',
  },
  argTypes: {
    variant:  { control: 'select', options: VARIANTS },
    as:       { control: 'select', options: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span'] },
    color:    { control: 'select', options: COLORS },
    children: { control: 'text' },
  },
};

export default meta;
type Story = StoryObj<typeof Text>;

export const Default: Story = {
  parameters: {
    docs: { description: { story: 'A paragraph in the base text style, 14px regular (body-m-regular), in the body text color.' } },
  },
};

export const Styles: Story = {
  argTypes: { variant: { control: false }, as: { control: false }, children: { control: false } }, // each row shows its style's name
  render: ({ color }) => (
    <Stack gap="xs">
      {VARIANTS.map(variant => (
        <Text key={variant} as="p" variant={variant} color={color}>{variant}</Text>
      ))}
    </Stack>
  ),
  parameters: {
    docs: { description: { story: 'Every text style, by its name: the same name as its token (textStyle.heading.xl.bold) and its Figma text style. Change the color in Controls.' } },
  },
};

export const Colors: Story = {
  argTypes: { color: { control: false }, as: { control: false }, children: { control: false } }, // each row shows its color's name
  render: ({ variant }) => (
    <Stack gap="xs">
      {COLORS.filter(color => color !== 'inverse').map(color => (
        <Text key={color} variant={variant} color={color}>{color}</Text>
      ))}
    </Stack>
  ),
  parameters: {
    docs: { description: { story: 'The text colors, from semantic.color.text.*. inverse is for text on a dark fill, so it is not shown on the page background. Change the style in Controls.' } },
  },
};

export const FormHeading: Story = {
  args: { children: 'Create your account', variant: 'heading-xl-bold', as: 'h1' },
  argTypes: { color: { control: false } }, // the title keeps the body color; the line under it is neutral-light
  render: ({ children, variant, as }) => (
    <form style={{ maxWidth: '20rem' }} onSubmit={event => event.preventDefault()}>
      <Stack gap="m">
        <Stack gap="2xs">
          <Text as={as} variant={variant}>{children}</Text>
          <Text color="neutral-light">It takes less than a minute.</Text>
        </Stack>
        <Input label="Full name" />
        <Input label="Email" type="email" />
        <Button variant="primary" type="submit">Create account</Button>
      </Stack>
    </form>
  ),
  parameters: {
    docs: { description: { story: 'A form heading with no PageHeader: the H1 is heading-xl-bold (24px, page-structure.md), the line under it neutral-light. Stack sets the space, Text has no margin.' } },
  },
};
