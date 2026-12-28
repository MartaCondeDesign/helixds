import * as React from 'react';
import type { Preview, Decorator } from '@storybook/react-vite';
import { withThemeByDataAttribute } from '@storybook/addon-themes';
import type { ArgTypesEnhancer, SBType, StrictArgTypes } from 'storybook/internal/types';

// 1. Load Helix tokens (CSS custom properties)
import '@helixds/tokens/helix.css';
// 2. Load Helix component CSS (globals.css with Tailwind + component styles)
import '@helixds/react/globals.css';
// 3. Storybook-only "Reduced motion" toolbar control — see withReducedMotion below.
import './reduced-motion.css';
import { FigmaDocsPage } from './FigmaDocsPage';

// Toggles a class mirroring `@media (prefers-reduced-motion: reduce)` on <html> — a real OS setting
// can't be flipped from the browser, so this simulates it the same way the theme switcher below
// simulates dark mode via `data-theme` instead of `prefers-color-scheme`.
const withReducedMotion: Decorator = (Story, context) => {
  const reduced = context.globals.motion === 'reduce';
  React.useEffect(() => {
    document.documentElement.classList.toggle('sb-reduced-motion', reduced);
  }, [reduced]);
  return Story();
};

// The props table and Controls list props in the order of the story file's `args` (meta.args first): Figma's
// order, variants first (apps/storybook/CLAUDE.md › Props in Figma's order). Storybook 8 kept that order;
// Storybook 10's inferArgTypes puts every arg whose argType has no `type` (no docgen type: value, onChange,
// placeholder…) first. So this puts the args' order back and gives those args the type inferArgTypes would
// (string, number, boolean, function, array, object for the rest, undefined included), which keeps them in place. Props with no arg follow.
const inferredType = (value: unknown): SBType => {
  if (Array.isArray(value)) return { name: 'array', value: { name: 'other', value: 'unknown' } };
  const kind = typeof value;
  if (kind === 'string' || kind === 'number' || kind === 'boolean' || kind === 'function') return { name: kind };
  return { name: 'object', value: {} };
};
const argsOrder: ArgTypesEnhancer = (context) => {
  const { argTypes, initialArgs = {} } = context;
  const ordered: StrictArgTypes = {};
  for (const [key, value] of Object.entries(initialArgs)) {
    const argType = argTypes[key] ?? { name: key };
    ordered[key] = argType.type ? argType : { ...argType, type: inferredType(value) };
  }
  for (const key of Object.keys(argTypes)) if (!(key in ordered)) ordered[key] = argTypes[key]!;
  return ordered;
};
// After the docgen enhancer (the first pass), before inferArgTypes and inferControls.
argsOrder.secondPass = true;

const preview: Preview = {
  argTypesEnhancers: [argsOrder],
  // className is for developers (extra CSS classes on a component's root) — stories use it only to give a
  // field a fixed width. Kept out of the Controls panel so it isn't mistaken for a design property; the
  // value set in a story's args still applies.
  argTypes: {
    className: { table: { disable: true } },
  },

  globalTypes: {
    motion: {
      name: 'Motion',
      description: 'Simulate prefers-reduced-motion',
      defaultValue: 'no-preference',
      toolbar: {
        icon: 'lightning',
        items: [
          { value: 'no-preference', title: 'Motion: on' },
          { value: 'reduce', title: 'Motion: reduced' },
        ],
      },
    },
  },

  parameters: {
    options: {
      // Top-level sections in this fixed order; inside Components and Layout, components are ALPHABETICAL —
      // the same order as their Figma pages (rule: CLAUDE.md → "Alphabetical component order"). Stories
      // inside one component keep their file order (Default first). Storybook serializes this function,
      // so it must stay self-contained plain JavaScript (no outside references, no TS annotations).
      // @ts-expect-error -- untyped on purpose: Storybook evaluates this source as plain JS when indexing
      storySort: (a, b) => {
        const sections = ['Getting Started', 'Use with AI', 'Metrics', 'Changelog', 'Foundation', 'Assets', 'Components', 'Patterns', 'Pages', 'Layout'];
        // Metrics (owner 2026-12-16): Health first, then Usage, Status, AI (Readability, Evals, AI Speed) and Accessibility.
        const metrics = ['Metrics/Health', 'Metrics/Usage', 'Metrics/Props', 'Metrics/Status', 'Metrics/Accessibility', 'Metrics/AI/Readability', 'Metrics/AI/Speed', 'Metrics/AI/Evals'];
        // Foundation: the token collections, then Missing Tokens (owner 2026-12-17) last. Inside Primitives and
        // Semantic, Color first and the rest alphabetical (owner 2026-12-28).
        const foundation = ['Foundation/Primitives', 'Foundation/Semantic', 'Foundation/Text Styles', 'Foundation/Missing Tokens'];
        const section = a.title.split('/')[0];
        const ia = sections.indexOf(section);
        const ib = sections.indexOf(b.title.split('/')[0]);
        const ra = ia === -1 ? sections.length : ia;
        const rb = ib === -1 ? sections.length : ib;
        if (ra !== rb) return ra - rb;
        if (section === 'Foundation') { const fa = foundation.indexOf(a.title), fb = foundation.indexOf(b.title); if (fa !== fb) return (fa === -1 ? 99 : fa) - (fb === -1 ? 99 : fb); if (a.title === 'Foundation/Primitives' || a.title === 'Foundation/Semantic') { const ca = a.name === 'Color' ? 0 : 1, cb = b.name === 'Color' ? 0 : 1; return ca !== cb ? ca - cb : a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }); } return 0; }
        if (section === 'Metrics') { const ma = metrics.indexOf(a.title), mb = metrics.indexOf(b.title); if (ma !== mb) return (ma === -1 ? 99 : ma) - (mb === -1 ? 99 : mb); return 0; }
        if (a.title === b.title || (section !== 'Components' && section !== 'Layout')) return 0;
        return a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
      },
    },
    // Background is driven by the theme switcher via CSS vars (--helix-color-fill-page).
    // Disabling the fixed backgrounds panel so it doesn't override the token-based body bg.
    backgrounds: { disabled: true },
    // Docs page settings
    docs: {
      toc: true, // Table of contents in Docs
      // the default page + a "Code → Figma" table under the props (.storybook/FigmaDocsPage.tsx)
      page: FigmaDocsPage,
    },
    // a11y addon: WCAG 2.2 AA baseline
    a11y: {
      config: {
        rules: [
          { id: 'color-contrast', enabled: true },
          { id: 'label', enabled: true },
          { id: 'button-name', enabled: true },
        ],
      },
    },
  },

  // Light / Dark theme switcher using data-theme attribute
  // Helix tokens read `[data-theme="dark"]` + `prefers-color-scheme: dark`
  decorators: [
    withReducedMotion,
    withThemeByDataAttribute({
      themes: {
        Light: 'light',
        Dark:  'dark',
      },
      defaultTheme: 'Light',
      attributeName: 'data-theme',
    }),
  ],
};

export default preview;
