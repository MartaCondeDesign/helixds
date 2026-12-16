// Shared render helpers for the Foundation/* story files. Not a *.stories.tsx file itself —
// Storybook's glob (../stories/**/*.stories.@(ts|tsx)) won't pick this up as a story.

// StoryHeader is app-wide (every story, not just Foundation), so it lives in stories/_shared/ — see
// apps/storybook/CLAUDE.md. Re-exported here so the existing Foundation/*.stories.tsx imports (all of
// which import from './_shared') don't need touching.
export { StoryHeader } from '../_shared/StoryHeader';
// Every token table sits in a bordered frame, the same on every Foundation page (owner 2026-12-16): the table goes
// edge to edge inside it, with no border of its own. A new token table uses this, never its own border. The frame
// wears Helix Card's own tokens (fill, border, radius) instead of importing Card: verify:storybook-tokens renders
// these pages in Node, where @helixds/react doesn't resolve.
export const frameStyle: React.CSSProperties = {
  background: 'var(--helix-card-fill)', border: '1px solid var(--helix-card-border)',
  borderRadius: 'var(--helix-card-radius)', overflow: 'hidden',
};

// A titled block (one primitive color family…): the frame, with the title and the content inside its padding.
export function FrameBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ ...frameStyle, padding: 'var(--helix-card-padding)' }}>
      <div style={{
        fontFamily: 'var(--helix-card-header-fontFamily)', fontSize: 'var(--helix-card-header-fontSize)',
        fontWeight: 'var(--helix-card-header-fontWeight)', lineHeight: 'var(--helix-card-header-lineHeight)',
        color: 'var(--helix-color-text-neutral)', paddingBottom: 'var(--helix-card-header-paddingBottom)',
      }}>{title}</div>
      {children}
    </div>
  );
}
export function TableFrame({ children, spaced = false }: { children: React.ReactNode; spaced?: boolean }) {
  return (
    <div style={{ marginTop: 'var(--helix-spacing-s)', marginBottom: spaced ? 'var(--helix-spacing-xl)' : undefined }}>
      <div style={frameStyle}>{children}</div>
    </div>
  );
}

export const label12: React.CSSProperties = {
  fontSize: 11, fontFamily: 'monospace',
  color: 'var(--helix-color-text-neutral-light)',
  textAlign: 'center', wordBreak: 'break-all',
};

export function SectionHead({ title }: { title: string }) {
  return (
    <h3 style={{
      margin: '0 0 var(--helix-spacing-m)',
      fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
      textTransform: 'uppercase', color: 'var(--helix-color-text-neutral-lightest)',
    }}>
      {title}
    </h3>
  );
}

export function TableGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 'var(--helix-spacing-l)' }}>
      <h3 style={{
        margin: '0 0 var(--helix-spacing-m)',
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--helix-color-text-neutral-lightest)',
      }}>
        {title}
      </h3>
      {children}
    </div>
  );
}

// Type shape of a single DTCG token leaf ({ $value, $type, $description? }). $value is an alias string or a
// DTCG 2025.10 value object/array/number — render it with toCss() from packages/tokens/src/dtcg.mjs.
export type TokenLeaf = { $value: unknown; $type: string; $description?: string; $extensions?: Record<string, unknown> };
