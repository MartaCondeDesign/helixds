import type { Meta, StoryObj } from '@storybook/react-vite';
import { EvalsPage } from './_shared/quality-sections';

const meta: Meta = { title: 'Metrics/AI/Evals', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Overview: Story = { render: () => <EvalsPage /> };
