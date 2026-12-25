import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test';
import { FileInput, FileInputDoc } from '@helixds/react';
import { createComponentDocsParameters } from '../_shared/component-docs';

const meta: Meta<typeof FileInput> = {
  title:     'Components/FileInput',
  component:  FileInput,
  tags:      ['autodocs'],
  parameters: {
    ...createComponentDocsParameters(FileInputDoc),
  },
  // The field brings its own width (320px, every form field shares it); no className width here
  args: {
    invalid:      undefined,
    fullWidth:    undefined,
    disabled:     undefined,
    hideLabel:    undefined,
    label:        'Attachment',
    onChange:     fn(),
    multiple:     undefined,
    accept:       undefined,
    buttonLabel:  undefined,
    placeholder:  undefined,
    required:     undefined,
    description:  undefined,
    errorMessage: undefined,
    className:    undefined,
  },
  argTypes: {
    invalid:   { control: 'boolean' },
    // native attribute: docgen infers no type, so it is given one
    disabled:  { control: 'boolean', type: { name: 'boolean' } },
    required:  { control: 'boolean' },
    multiple:  { control: 'boolean' },
    fullWidth: { control: 'boolean' },
    hideLabel: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof FileInput>;

export const Default: Story = {
  args: { label: 'Attachment' },
};

export const WithDescription: Story = {
  args: {
    label:       'CV',
    accept:      '.pdf',
    description: 'PDF, up to 5 MB.',
  },
  parameters: {
    docs: { description: { story: '`accept` limits what the picker offers; say the same in `description`, since the browser only shows it inside the picker.' } },
  },
};

export const Multiple: Story = {
  args: {
    label:       'Photos',
    accept:      'image/*',
    multiple:    true,
    buttonLabel: 'Choose photos',
    placeholder: 'No photos chosen',
    description: 'JPG or PNG. You can choose several.',
  },
  parameters: {
    docs: { description: { story: '`multiple` lets the user pick several files; the field then shows how many.' } },
  },
};

export const Invalid: Story = {
  args: {
    label:        'CV',
    accept:       '.pdf',
    invalid:      true,
    errorMessage: 'The file is larger than 5 MB',
  },
};

export const Required: Story = {
  args: {
    label:    'Signed contract',
    required: true,
  },
};

export const Disabled: Story = {
  args: {
    label:       'Attachment',
    disabled:    true,
    description: 'Save the form first to add files.',
  },
};

export const FullWidth: Story = {
  args: {
    label:     'Attachment',
    fullWidth: true,
  },
};

export const Chosen: Story = {
  args: { label: 'Attachment' },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByLabelText(/Attachment/);
    // A chosen file: the field shows its name in the value color
    await userEvent.upload(field, new File(['hello'], 'report.pdf', { type: 'application/pdf' }));
    await expect(within(canvasElement).getByText('report.pdf')).toBeInTheDocument();
  },
  parameters: {
    docs: { description: { story: 'A chosen file: the field shows its name. With `multiple` and several files it shows how many.' } },
  },
};

export const Dragging: Story = {
  args: { label: 'Attachment', description: 'Drop a file on the field to choose it.' },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByLabelText(/Attachment/);
    // A file dragged over the field: the wrapper gets data-dragging and the focus border
    await fireEvent.dragEnter(field);
    await waitFor(() => expect(canvasElement.querySelector('[data-helix-part="file-input-wrapper"]')).toHaveAttribute('data-dragging', 'true'));
    // Dragged away again: back to the default border
    await fireEvent.dragLeave(field);
    await waitFor(() => expect(canvasElement.querySelector('[data-helix-part="file-input-wrapper"]')).not.toHaveAttribute('data-dragging'));
  },
  parameters: {
    docs: { description: { story: 'The dragging state: while files are dragged over the field it shows the focus border, so the user sees where they will land. Dropping chooses them, natively.' } },
  },
};

export const KeyboardFocus: Story = {
  args: { label: 'Attachment' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field  = canvas.getByLabelText(/Attachment/);

    // Tab reaches the native file input, the one focusable element
    await userEvent.tab();
    await expect(field).toHaveFocus();

    // Enter and Space open the browser's own file picker (native): the field keeps focus
    await userEvent.keyboard('{Enter}');
    await expect(field).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(field).toHaveFocus();

    // Choosing a file shows its name in the field
    await userEvent.upload(field, new File(['hello'], 'report.pdf', { type: 'application/pdf' }));
    await expect(canvas.getByText('report.pdf')).toBeInTheDocument();
  },
  parameters: {
    docs: { description: { story: 'Keyboard test (contract `a11y.keyboardNav`): Tab focuses the field (Enter or Space then open the picker); a chosen file shows its name.' } },
  },
};
