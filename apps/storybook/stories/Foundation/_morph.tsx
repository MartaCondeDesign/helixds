// The Morph demo on Foundation/Semantic › Motion. Not a *.stories.tsx file: Semantic.stories.tsx loads it
// lazily, because verify:storybook-tokens renders the Foundation pages in Node, where @helixds/react doesn't
// resolve (the page then shows its token tables without the demo, which is all that check reads).
import * as React from 'react';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { Button, Card, Input, Morph, Switch } from '@helixds/react';
import { tokens } from '@helixds/tokens';
import { FrameBlock } from './_shared';

const ms = (v: string) => Number.parseFloat(v);
const OPEN = ms(tokens.semantic.duration.morph);
const CLOSE = ms(tokens.semantic.duration.slower);
const EXIT = ms(tokens.semantic.duration.exit);
const ENTER = ms(tokens.semantic.duration.enter);

// Slow motion: the engine reads the tokens from CSS, so overriding them on an ancestor slows the demo only.
const SLOW = 4;
const slowVars = {
  '--helix-duration-morph': `${OPEN * SLOW}ms`,
  '--helix-duration-slower': `${CLOSE * SLOW}ms`,
  '--helix-duration-exit': `${EXIT * SLOW}ms`,
  '--helix-duration-enter': `${ENTER * SLOW}ms`,
} as React.CSSProperties;

const text = { fontSize: 'var(--helix-textStyle-body-m-regular-fontSize)', lineHeight: 'var(--helix-textStyle-body-m-regular-lineHeight)', color: 'var(--helix-color-text-neutral-light)', margin: 0 };
const strong = { ...text, color: 'var(--helix-color-text-neutral)', fontWeight: 'var(--helix-textStyle-body-m-semibold-fontWeight)' };

const rules = [
  ['The box', 'The visible box of one becomes the box of the other: size, fill, border, radius and shadow.'],
  ['Pairs of the same kind', 'Parts pair up by their data-helix-part name: an -icon with an -icon, text (-label, -field, -header…) with text. They travel with the box, changing color, size and weight.'],
  ['Text that grows', 'When two texts start with the same words, those words stay and travel; only the rest fades in after them.'],
  ['What has no pair', 'Fades out first (duration.exit), then in (duration.enter).'],
];

const lanes = [
  { name: 'Box and pairs', start: 0, length: OPEN, label: `duration.morph ${OPEN}ms · easing.emphasized`, fill: 'var(--helix-color-fill-primary-interactive-default)' },
  { name: 'No pair, leaving', start: 0, length: EXIT, label: `duration.exit ${EXIT}ms`, fill: 'var(--helix-color-fill-secondary-interactive-dark-default)' },
  { name: 'No pair, arriving', start: EXIT, length: ENTER, label: `duration.enter ${ENTER}ms`, fill: 'var(--helix-color-fill-success-interactive-hover)' },
];

function Timeline() {
  const total = Math.max(OPEN, EXIT + ENTER);
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-s)' }}>
      {lanes.map(l => (
        <div key={l.name} style={{ display: 'grid', gridTemplateColumns: '10rem minmax(0, 1fr)', gap: 'var(--helix-spacing-m)', alignItems: 'center' }}>
          <span style={text}>{l.name}</span>
          <div style={{ position: 'relative', height: 'var(--helix-size-l)', background: 'var(--helix-color-fill-secondary-interactive-default)', borderRadius: 'var(--helix-radius-s)' }}>
            <div style={{
              position: 'absolute', top: 0, bottom: 0, left: `${(l.start / total) * 100}%`, width: `${(l.length / total) * 100}%`,
              background: l.fill, borderRadius: 'var(--helix-radius-s)', display: 'flex', alignItems: 'center',
              paddingInline: 'var(--helix-spacing-s)', color: 'var(--helix-color-text-inverse)', fontSize: 'var(--helix-textStyle-body-s-regular-fontSize)',
              fontWeight: 'var(--helix-textStyle-body-s-medium-fontWeight)', whiteSpace: 'nowrap', overflow: 'hidden',
            }}>{l.label}</div>
          </div>
        </div>
      ))}
      <p style={text}>Opening. Closing plays the same in reverse, with duration.slower ({CLOSE}ms) for the box and pairs.</p>
    </div>
  );
}

function Stage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'grid', gap: 'var(--helix-spacing-s)', alignContent: 'start' }}>
      <p style={strong}>{title}</p>
      <div style={{ minHeight: '13rem', padding: 'var(--helix-spacing-l)', background: 'var(--helix-color-fill-secondary-interactive-default)', borderRadius: 'var(--helix-radius-l)' }}>
        {children}
      </div>
    </div>
  );
}

function SearchDemo() {
  const [expanded, setExpanded] = React.useState(false);
  return (
    <Morph
      expanded={expanded}
      collapsedView={<Button variant="primary" icon={IconSearch} onClick={() => setExpanded(true)}>Search</Button>}
      expandedView={
        <div style={{ width: '20rem' }} onKeyDown={e => { if (e.key === 'Escape') setExpanded(false); }}>
          <Input label="Search" hideLabel icon={IconSearch} placeholder="Search components and tokens" fullWidth
            onBlur={e => { if (!e.currentTarget.value) setExpanded(false); }} />
        </div>
      }
    />
  );
}

function CardDemo() {
  const [expanded, setExpanded] = React.useState(false);
  return (
    <Morph
      expanded={expanded}
      collapsedView={<Button variant="primary" icon={IconPlus} onClick={() => setExpanded(true)}>New task</Button>}
      expandedView={
        <div style={{ width: '20rem' }}>
          <Card header="New task">
            <div style={{ display: 'grid', gap: 'var(--helix-spacing-l)' }}>
              <p style={text}>The title travels from the button into the card header and grows; the plus has no pair, so it fades.</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button variant="secondary" onClick={() => setExpanded(false)}>Close</Button>
              </div>
            </div>
          </Card>
        </div>
      }
    />
  );
}

export default function MorphDemo() {
  const [slow, setSlow] = React.useState(false);
  return (
    <FrameBlock title="Morph">
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-xl)', ...(slow ? slowVars : {}) }}>
        <p style={text}>
          One element reshapes into another, so the person sees where the new thing comes from. Built with{' '}
          <code>{'<Morph expanded collapsedView expandedView />'}</code> from @helixds/react: it finds the shared parts by itself,
          so it plays the same on any pair of components. Rules: .ai/maps/patterns/morph.md.
        </p>
        <Switch label={`Slow motion (×${SLOW})`} checked={slow} onChange={setSlow} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 22rem), 1fr))', gap: 'var(--helix-spacing-l)' }}>
          <Stage title="Button into search field (Esc or leave it empty to close)"><SearchDemo /></Stage>
          <Stage title="Button into card"><CardDemo /></Stage>
        </div>
        <Timeline />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))', gap: 'var(--helix-spacing-l)' }}>
          {rules.map(([title, body], i) => (
            <div key={title} style={{ display: 'grid', gap: 'var(--helix-spacing-xs)', alignContent: 'start' }}>
              <p style={strong}>{i + 1}. {title}</p>
              <p style={text}>{body}</p>
            </div>
          ))}
        </div>
      </div>
    </FrameBlock>
  );
}
