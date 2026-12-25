// "Use with AI": how an app team points its coding agent at Helix (the skill, the MCP server, the lint plugin,
// AGENTS.md and llms.txt), with every command ready to copy. Roadmap item D3 of the State of AI audit
// (.state-of-ai/roadmaps/). Every link here must answer 200: they are checked by hand when this page changes.
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card, IconButton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '@helixds/react';
import { IconCheck, IconCopy } from '@tabler/icons-react';
import { StoryHeader } from './_shared/StoryHeader';
import { TableCard } from './_shared/TableCard';

const meta: Meta = {
  title: 'Use with AI',
  tags: ['!autodocs'], // one story: its Docs page would repeat it
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj;

const REPO = 'https://github.com/MartaCondeDesign/helixds';

const sectionStyle: React.CSSProperties = { marginTop: 'var(--helix-spacing-xl)', display: 'grid', gap: 'var(--helix-spacing-s)' };
const sectionTitleStyle: React.CSSProperties = { margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--helix-color-text-neutral)' };
const textStyle: React.CSSProperties = { margin: 0, fontSize: 14, lineHeight: '24px', color: 'var(--helix-color-text-neutral-light)' };
const preStyle: React.CSSProperties = {
  margin: 0,
  padding: 'var(--helix-spacing-m)',
  paddingRight: 'var(--helix-spacing-xl)',
  borderRadius: 'var(--helix-radius-m)',
  background: 'var(--helix-color-fill-surface)',
  border: '1px solid var(--helix-color-border-neutral-light)',
  fontFamily: 'monospace',
  fontSize: 13,
  lineHeight: 1.6,
  color: 'var(--helix-color-text-neutral)',
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
};

// A command or config to paste, with a copy button in its corner.
function CodeBlock({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div style={{ position: 'relative' }}>
      <pre style={preStyle}><code>{code}</code></pre>
      <span style={{ position: 'absolute', top: 'var(--helix-spacing-xs)', right: 'var(--helix-spacing-xs)' }}>
        <IconButton icon={copied ? IconCheck : IconCopy} label={copied ? `${label}: copied` : `Copy ${label}`} size="s" onClick={copy} />
      </span>
    </div>
  );
}

function Step({ n, title, text, code, label }: { n: number; title: string; text: React.ReactNode; code: string; label: string }) {
  return (
    <Card header={`${n}. ${title}`}>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-s)' }}>
        <p style={textStyle}>{text}</p>
        <CodeBlock code={code} label={label} />
      </div>
    </Card>
  );
}

const MCP_JSON = `{
  "mcpServers": {
    "helix": { "command": "npx", "args": ["-y", "@helixds/mcp"] }
  }
}`;

const TOOLS: Array<[string, string]> = [
  ['helix_list_components', 'Every Helix component, so the agent checks one exists before building it.'],
  ['helix_get_contracts', 'The contracts of every component it will use, in one call: import line, props, accessibility, governance.'],
  ['helix_get_contract', 'The same, for one component.'],
  ['helix_search_tokens', 'The token for a concept ("danger background", "subtle text"), with its light and dark values.'],
  ['helix_validate_snippet', 'Lints and type-checks JSX against Helix before the file is written, with the fixes it can apply.'],
  ['helix_get_pattern', 'A design pattern (empty state, form validation, search and filter) and the components it uses.'],
  ['helix_get_archetype', 'A family playbook: which member to pick when several could fit (Modal or SidePanel, Toast or Alert).'],
];

const AGENTS: Array<[string, string, string]> = [
  ['Claude Code', 'claude mcp add helix -- npx -y @helixds/mcp', 'or .mcp.json at the project root'],
  ['Cursor', '.cursor/mcp.json', 'the JSON above'],
  ['Codex', 'codex mcp add helix -- npx -y @helixds/mcp', 'CLI, IDE extension and desktop app share it'],
  ['Gemini CLI', '.gemini/settings.json', 'the JSON above, under mcpServers'],
];

const LINKS: Array<[string, string, string]> = [
  ['AGENTS.md', `${REPO}/blob/main/AGENTS.md`, 'The rules for agents building with Helix. Also shipped in @helixds/react.'],
  ['llms.txt', 'https://raw.githubusercontent.com/MartaCondeDesign/helixds/main/llms.txt', 'An index of the packages, components and where each rule lives, for any model that can fetch a URL.'],
  ['use-helix skill', `${REPO}/blob/main/.ai/skills/use-helix.md`, 'The skill the command above installs.'],
  ['@helixds/mcp', 'https://www.npmjs.com/package/@helixds/mcp', 'The MCP server on npm.'],
  ['@helixds/eslint-plugin', 'https://www.npmjs.com/package/@helixds/eslint-plugin', 'The lint rules on npm.'],
  ['Getting started', `${REPO}/blob/main/docs/getting-started.md`, 'Installing Helix in a React app.'],
];

export const Overview: Story = {
  render: () => (
    <div style={{ maxWidth: 980 }}>
      <StoryHeader
        title="Use with AI"
        description="How to point a coding agent (Claude Code, Cursor, Codex, Gemini) at Helix, so it reads each component's real props and tokens instead of guessing them. Every command is ready to copy."
      />

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Set up your app</h2>
        <p style={textStyle}>In an app that already installed <code>@helixds/react</code>. Each step works on its own; together they cover what an agent reads, asks and gets checked on.</p>
        <Step
          n={1}
          title="The skill"
          label="the skill command"
          text={<>Installs <code>use-helix</code>: where each component's real props are, and the mistakes agents make when they guess. Works for Claude Code, Cursor, Codex, Copilot and other agents.</>}
          code="npx skills add MartaCondeDesign/helixds --skill use-helix"
        />
        <Step
          n={2}
          title="The MCP server"
          label="the MCP config"
          text={<>Gives the agent Helix's tools (the table below). Add it to your agent's MCP config; it reads the contracts and tokens of the version your app installed.</>}
          code={MCP_JSON}
        />
        <Step
          n={3}
          title="The lint rules"
          label="the lint command"
          text={<>Flags raw colors and spacing, invented props, anti-synonyms (<code>onPress</code> for <code>onClick</code>) and native controls, in the editor and in CI.</>}
          code="npm i -D @helixds/eslint-plugin"
        />
        <Step
          n={4}
          title="The agent guide"
          label="the AGENTS.md command"
          text={<>Copies Helix's rules for agents to your project root, where every agent looks for them.</>}
          code="cp node_modules/@helixds/react/AGENTS.md ./AGENTS.md"
        />
      </section>

      <section style={sectionStyle}>
        <TableCard title="MCP server by agent">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Agent</TableHeaderCell>
                <TableHeaderCell>Command or file</TableHeaderCell>
                <TableHeaderCell>Note</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {AGENTS.map(([agent, where, note]) => (
                <TableRow key={agent}>
                  <TableCell><strong>{agent}</strong></TableCell>
                  <TableCell><code style={{ fontSize: 12 }}>{where}</code></TableCell>
                  <TableCell>{note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      </section>

      <section style={sectionStyle}>
        <TableCard title="MCP tools" description="Every tool is read-only.">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Tool</TableHeaderCell>
                <TableHeaderCell>What it answers</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {TOOLS.map(([tool, what]) => (
                <TableRow key={tool}>
                  <TableCell><code style={{ fontSize: 12 }}>{tool}</code></TableCell>
                  <TableCell>{what}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Full guardrails, from a clone</h2>
        <p style={textStyle}>
          Helix's own hooks go further: a file that uses a Helix component can't be written until the agent has read its
          contract, every written file is linted, and patching Helix in <code>node_modules</code> asks you first. They run
          Helix's scripts, so they need a clone of the repo.
        </p>
        <CodeBlock label="the setup command" code={`git clone ${REPO}.git
cd helixds && pnpm install
pnpm setup:ai /path/to/your-app`} />
      </section>

      <section style={sectionStyle}>
        <TableCard title="Where everything lives">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>File</TableHeaderCell>
                <TableHeaderCell>What it is</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {LINKS.map(([name, href, what]) => (
                <TableRow key={name}>
                  <TableCell><a href={href} target="_blank" rel="noreferrer" style={{ color: 'var(--helix-color-text-primary)', textDecoration: 'underline' }}>{name}</a></TableCell>
                  <TableCell>{what}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      </section>
    </div>
  ),
};
