import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/vite';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const config: StorybookConfig = {
  stories: [
    '../stories/**/*.stories.@(ts|tsx)',
  ],

  addons: [
    '@storybook/addon-docs',         // Docs pages and the blocks FigmaDocsPage uses
    '@storybook/addon-a11y',         // Accessibility checks on every story
    '@storybook/addon-themes',       // Light / Dark theme switcher
    // Bare package name — NOT '/manager', NOT '/preview'. Storybook's addon resolver
    // special-cases any entry ending in "/manager" as manager-only (short-circuits before
    // ever checking for a "/preview" sibling); an entry ending in "/preview" that doesn't
    // itself match that short-circuit falls through to being probed as a preset instead
    // and silently contributes nothing. The bare name is the only form that makes the
    // resolver auto-discover BOTH the "./manager" and "./preview" exports below.
    '@helixds/storybook-addon-tokens',
    // Storybook as an agent-readable API: an MCP server at /mcp (dev server) and the component manifests
    // (/manifests/components.json). Roadmap item M1 of the State of AI audit (.state-of-ai/roadmaps/).
    '@storybook/addon-mcp',
  ],

  // Storybook 10's onboarding checklist and "what's new" toast: noise on a design system's docs site.
  features: { sidebarOnboardingChecklist: false, menuOnboardingChecklist: false },
  core: { disableWhatsNewNotifications: true },

  framework: {
    name: '@storybook/react-vite',
    options: {},
  },

  // Local sample assets (e.g. public/avatars — Pexels portraits), served at the Storybook root.
  staticDirs: ['../public'],

  viteFinal: async (config) => {
    config.plugins ??= [];
    config.plugins.push(tailwindcss());

    // Allow Vite to serve files from the monorepo root.
    // The project path contains non-ASCII chars (Documentación) which causes
    // NFD/NFC mismatch between Vite's fs.allow check and the browser URL.
    // strict:false bypasses the check so @fs URLs resolve correctly.
    config.server ??= {};
    config.server.fs = { strict: false };

    // Resolve the bare "@helixds/react" import to TypeScript source so dist/
    // build is not required. Regex ensures subpaths like @helixds/react/globals.css
    // still resolve through the package's own exports map (which points to src/).
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const srcIndex  = path.resolve(__dirname, '../../../packages/core/src/index.ts');
    config.resolve ??= {};
    const existingAlias = config.resolve.alias;
    const aliasArray = Array.isArray(existingAlias) ? existingAlias : [];
    config.resolve.alias = [
      ...aliasArray,
      { find: /^@helixds\/react$/, replacement: srcIndex },
    ];

    // Force automatic JSX transform for all files including @fs-served packages/core files.
    // Without this, esbuild compiles JSX to React.createElement() (classic) instead of
    // _jsx() (automatic), which crashes components that don't explicitly import React.
    config.esbuild = {
      ...(config.esbuild ?? {}),
      jsx: 'automatic',
      jsxImportSource: 'react',
    };

    return config;
  }
};

export default config;
