import type { Meta, StoryObj } from '@storybook/react';
import { ActivityPage, HealthScore } from './_shared/quality-sections';

const meta: Meta = { title: 'Metrics/Health', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

export const Score: Story = { render: () => <HealthScore /> };
export const Activity: Story = { render: () => <ActivityPage /> };
