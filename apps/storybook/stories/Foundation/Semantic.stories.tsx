import * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { StoryHeader } from './_shared';
// Every list on this page comes from tokens.json through _tokens.tsx — rows, values and $description. Add,
// rename or change a semantic token there and it shows here with no edit; previews draw through the token's
// own CSS var, so they follow a value change and the light/dark toolbar. A new semantic category lands in
// the end of the last story (Motion) until it gets its own.
import { CLAIMED, OtherTokens, TokenTable, type TokenRow } from './_tokens';

// The Morph demo uses @helixds/react, which verify:storybook-tokens can't load in Node: loaded lazily, the page
// renders there without it (see _morph.tsx).
const MorphDemo = React.lazy(() => import('./_morph'));

const meta: Meta = {
  title: 'Foundation/Semantic',
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj;


// semantic.spacing holds two scales: the t-shirt one (xs, m…) and the older context one (component-*, layout-*).
const isContextKey = (row: TokenRow) => row.key.includes('-');

export const Spacing: Story = {
  render: () => (
    <div>
      <StoryHeader title="Spacing" description="The t-shirt spacing scale components actually consume: aliases the raw primitive.spacing.* percentage scale." />
      <TokenTable title="T-shirt scale" path="semantic.spacing" preview="bar" only={row => !isContextKey(row)} />
      <TokenTable title="Context scale" path="semantic.spacing" preview="bar" only={isContextKey} />
    </div>
  ),
};

export const Radius: Story = {
  render: () => (
    <div>
      <StoryHeader title="Radius" description="No primitive layer exists for radius: these values ARE the scale, defined directly at the semantic layer." />
      <TokenTable path="semantic.radius" preview="radius" />
    </div>
  ),
};

export const Sizing: Story = {
  render: () => (
    <div>
      <StoryHeader title="Sizing" description="semantic.size: the shared t-shirt height ladder for Button and Input/Select (ADR-002 › Sizes)." />
      <TokenTable path="semantic.size" preview="square" />
    </div>
  ),
};

export const BorderWidth: Story = {
  name: 'Border width',
  render: () => (
    <div>
      <StoryHeader title="Border width" description="Stroke widths for borders. A component with a border keeps the same width in every state: only its color changes." />
      <TokenTable path="semantic.borderWidth" preview="border" />
    </div>
  ),
};

export const Shadows: Story = {
  render: () => (
    <div>
      <StoryHeader title="Shadows" description="The shadow scale components actually consume. Each one aliases primitive.shadow.* in light and primitive.shadow.dark.* in dark: switch the theme in the toolbar to see both." />
      <TokenTable path="semantic.shadow" preview="shadow" />
    </div>
  ),
};

export const Typography: Story = {
  render: () => (
    <div>
      <StoryHeader title="Typography" description="The line-height paired with each font size, and the smaller font sizes used below the tablet breakpoint. Text Styles combine these with the primitives." />
      <TokenTable title="Line height" path="semantic.lineHeight" preview="lineHeight" />
      <TokenTable title="Font size on mobile" path="semantic.fontSize" preview="fontSize" />
    </div>
  ),
};

// The glass surface: color.fill.page mixed with what is behind it at opacity.glass, over a backdrop blurred by
// blur.glass. Drawn over color so the blur has something to show: on a plain page it looks like any solid card.
const glassBackdrop = [
  'radial-gradient(circle at 20% 35%, var(--helix-primitive-color-blue-500) 0 22%, transparent 23%)',
  'radial-gradient(circle at 75% 70%, var(--helix-primitive-color-violet-500) 0 26%, transparent 27%)',
  'radial-gradient(circle at 60% 15%, var(--helix-primitive-color-orange-400) 0 13%, transparent 14%)',
  'var(--helix-color-fill-page)',
].join(', ');

export const Glass: Story = {
  render: () => (
    <div>
      <StoryHeader title="Glass" description="A floating layer over content that moves or has color (sticky header, Toast, Popover, Menu, Modal backdrop): color.fill.page at opacity.glass over a backdrop blurred by blur.glass. Not for static cards on a plain page, where there is nothing to blur (ADR-002 › Glass)." />
      <div style={{ position: 'relative', height: 200, borderRadius: 'var(--helix-radius-l)', overflow: 'hidden', background: glassBackdrop, display: 'grid', placeItems: 'center', marginBottom: 'var(--helix-spacing-l)' }}>
        <div style={{
          width: 280, padding: 'var(--helix-spacing-l)', borderRadius: 'var(--helix-radius-l)',
          background: 'color-mix(in srgb, var(--helix-color-fill-page) calc(var(--helix-opacity-glass) * 100%), transparent)',
          backdropFilter: 'blur(var(--helix-blur-glass))', WebkitBackdropFilter: 'blur(var(--helix-blur-glass))',
          border: 'var(--helix-borderWidth-thin) solid var(--helix-color-border-neutral-light)', boxShadow: 'var(--helix-shadow-m)',
          color: 'var(--helix-color-text-neutral)',
        }}>
          <strong>Glass surface</strong>
          <div style={{ color: 'var(--helix-color-text-neutral-light)' }}>Text keeps AA over any backdrop.</div>
        </div>
      </div>
      <TokenTable title="Blur" path="semantic.blur" preview="blur" only={row => row.key === 'glass'} />
      <TokenTable title="Opacity" path="semantic.opacity" preview="opacity" />
    </div>
  ),
};

export const Motion: Story = {
  render: () => (
    <div>
      <StoryHeader title="Motion" description="Duration, easing, transform and blur roles for animations and transitions. Each dot replays its transition." />
      <TokenTable title="Duration" path="semantic.duration" preview="duration" />
      <TokenTable title="Easing" path="semantic.easing" preview="easing" />
      <TokenTable title="Transform" path="semantic.transform" preview={row => (row.key.startsWith('lift.') ? 'lift' : 'scale')} />
      <TokenTable title="Blur" path="semantic.blur" preview="blur" only={row => row.key !== 'glass'} />
      <React.Suspense fallback={null}><MorphDemo /></React.Suspense>
      {/* A semantic category with no story yet shows here; nothing while every category has one. */}
      <OtherTokens layer="semantic" claimed={CLAIMED.semantic} />
    </div>
  ),
};
