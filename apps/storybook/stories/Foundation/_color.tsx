import { useEffect, useState } from 'react';
import { IconFolder } from '@tabler/icons-react';
import { SectionHead, StoryHeader, TableFrame } from './_shared';
import { TokenTable } from './_tokens';
// Imported directly from source (not dist/index.ts, which only holds resolved values) so this table
// reflects $value (the primitive it aliases) and $description automatically on every token change —
// no hardcoded list to keep in sync by hand. resolveJsonModule is enabled in tsconfig.json.
import tokensJson from '../../../../packages/tokens/src/tokens.json';


type ColorToken = { $value: string; $type: string; $description?: string };
/** One surface's tokens by their name under it, levels joined by dots (`neutral.light`); a group's $root token
 *  (DTCG 2025.10) is the group's own name (`neutral`). */
type ColorGroup = Record<string, ColorToken>;
function flatGroup(node: Record<string, unknown>, at: string[] = []): ColorGroup {
  return Object.entries(node).reduce<ColorGroup>((out, [key, child]) => {
    if ((key.startsWith('$') && key !== '$root') || !child || typeof child !== 'object') return out;
    const where = key === '$root' ? at : [...at, key];
    if ('$value' in child) out[where.join('.')] = child as ColorToken;
    else Object.assign(out, flatGroup(child as Record<string, unknown>, where));
    return out;
  }, {});
}
const semanticColor: Record<string, ColorGroup> = Object.fromEntries(
  Object.entries(tokensJson.semantic.color as unknown as Record<string, Record<string, unknown>>)
    .filter(([kind]) => !kind.startsWith('$'))
    .map(([kind, group]) => [kind, flatGroup(group)]),
);
/** The CSS var of a token named `kind` + `key` (`border`, `neutral.light` → --helix-color-border-neutral-light). */
const colorVar = (kind: string, key: string) => `--helix-color-${kind}-${key.replace(/\./g, '-')}`;

function primitiveRef(value: string): string {
  return value.startsWith('{') && value.endsWith('}') ? value.slice(1, -1) : value;
}

// ── Resolved values, following Storybook's theme toolbar ────────────────
// Dark mode is driven by `:root[data-theme="dark"]` in the generated CSS (built from packages/tokens/src/tokens.dark.json,
// the DTCG resolver's dark context — see helix.resolver.json), and
// the toolbar's light/dark switch (withThemeByDataAttribute in .storybook/preview.tsx) sets that attribute.
// The page has no switch of its own: it re-reads every --helix-color-* var whenever the attribute changes.

function useResolvedHexes(): Record<string, string> {
  const [hexes, setHexes] = useState<Record<string, string>>({});
  useEffect(() => {
    const read = () => {
      const styles = getComputedStyle(document.documentElement);
      const next: Record<string, string> = {};
      for (const [kind, group] of Object.entries(semanticColor)) {
        for (const key of Object.keys(group)) {
          const varName = colorVar(kind, key);
          next[`${kind}-${key}`] = styles.getPropertyValue(varName).trim() || varName;
        }
      }
      setHexes(next);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return hexes;
}

// ── Swatch preview (small, per row) ──────────────────────────────────────

// fill, text, icon and border get their own swatch; any other group (chart…) is drawn as a fill.
type ColorKind = string;

function SwatchPreview({ kind, varName }: { kind: ColorKind; varName: string }) {
  const box: React.CSSProperties = {
    width: 32, height: 32, borderRadius: 6, flexShrink: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  };
  if (kind !== 'border' && kind !== 'icon' && kind !== 'text') {
    return <div style={{ ...box, background: `var(${varName})`, border: '1px solid var(--helix-color-border-neutral-light)' }} />;
  }
  if (kind === 'border') {
    return <div style={{ ...box, background: 'var(--helix-color-fill-surface)', border: `2px solid var(${varName})` }} />;
  }
  if (kind === 'icon') {
    return (
      <div style={{ ...box, background: 'var(--helix-color-fill-surface)', border: '1px solid var(--helix-color-border-neutral-light)' }}>
        <IconFolder size={16} color={`var(${varName})`} />
      </div>
    );
  }
  // text: on the fill it's used on (owner 2026-12-22): text.inverse on fill.inverse, text.disabled on
  // fill.disabled. The disabled sample is marked data-disabled: WCAG 1.4.3 exempts disabled text (ADR-006).
  const fill = varName === '--helix-color-text-inverse' ? 'var(--helix-color-fill-inverse)'
    : varName === '--helix-color-text-disabled' ? 'var(--helix-color-fill-disabled)' : 'var(--helix-color-fill-surface)';
  return (
    <div data-disabled={varName === '--helix-color-text-disabled' ? '' : undefined}
      style={{ ...box, background: fill, border: '1px solid var(--helix-color-border-neutral-light)' }}>
      <span style={{ fontSize: 14, fontWeight: 700, color: `var(${varName})` }}>Aa</span>
    </div>
  );
}

// ── Table ─────────────────────────────────────────────────────────────────

const thStyle: React.CSSProperties = {
  textAlign: 'left', padding: 'var(--helix-spacing-xs) var(--helix-spacing-s)', fontSize: 11, fontWeight: 600,
  letterSpacing: '0.04em', textTransform: 'uppercase',
  color: 'var(--helix-color-text-neutral-lightest)',
  borderBottom: '1px solid var(--helix-color-border-neutral)',
  borderRight: '1px solid var(--helix-color-border-neutral-light)',
};
const tdStyle: React.CSSProperties = {
  padding: 'var(--helix-spacing-xs) var(--helix-spacing-s)', verticalAlign: 'middle',
  borderRight: '1px solid var(--helix-color-border-neutral-light)',
};

function ColorTable({ kind, tokens, hexes }: { kind: ColorKind; tokens: ColorGroup; hexes: Record<string, string> }) {
  return (
    <TableFrame spaced>
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr style={{ background: 'var(--helix-color-fill-surface)' }}>
          <th style={thStyle}>Color</th>
          <th style={thStyle}>Primitive</th>
          <th style={thStyle}>Hex</th>
          <th style={{ ...thStyle, borderRight: 'none' }}>Description</th>
        </tr>
      </thead>
      <tbody>
        {Object.entries(tokens).map(([key, tok]) => {
          const hex = hexes[`${kind}-${key}`] ?? colorVar(kind, key);
          return (
            <tr key={key} style={{ borderTop: '1px solid var(--helix-color-border-neutral-light)' }}>
              <td style={tdStyle}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--helix-spacing-xs)' }}>
                  <SwatchPreview kind={kind} varName={colorVar(kind, key)} />
                  <code style={{ fontSize: 12, color: 'var(--helix-color-text-neutral)' }}>{kind}.{key}</code>
                </div>
              </td>
              <td style={tdStyle}>
                <code style={{ fontSize: 11, color: 'var(--helix-color-text-neutral-lightest)' }}>{primitiveRef(tok.$value)}</code>
              </td>
              <td style={tdStyle}>
                <code style={{ fontSize: 11, color: 'var(--helix-color-text-neutral-light)' }}>{hex}</code>
              </td>
              <td style={{ ...tdStyle, borderRight: 'none' }}>
                <span style={{ fontSize: 12, color: 'var(--helix-color-text-neutral-light)' }}>{tok.$description ?? '—'}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
    </TableFrame>
  );
}

export function ColorPage() {
  const hexes = useResolvedHexes();
  return (
    <div style={{ maxWidth: 760 }}>
      <StoryHeader
        title="Color"
        description="Every semantic color token, the primitive it aliases, its resolved hex, and its usage description: all read live from tokens.json. Switch light/dark with the theme button in the toolbar."
      />
      <div style={{ background: 'var(--helix-color-fill-page)', borderRadius: 12 }}>
        {/* Every color group in tokens.json (fill, text, icon, border, chart…) — a new group shows up on its own. */}
        {(Object.keys(semanticColor) as ColorKind[]).map(kind => (
          <div key={kind}>
            <SectionHead title={kind.charAt(0).toUpperCase() + kind.slice(1)} />
            <ColorTable kind={kind} tokens={semanticColor[kind]} hexes={hexes} />
          </div>
        ))}
        <GlassSection />
      </div>
    </div>
  );
}

// The glass surface: color.fill.page mixed with what is behind it at opacity.glass, over a backdrop blurred by
// blur.glass. Drawn over color so the blur has something to show: on a plain page it looks like any solid card.
const glassBackdrop = [
  'radial-gradient(circle at 20% 35%, var(--helix-primitive-color-blue-500) 0 22%, transparent 23%)',
  'radial-gradient(circle at 75% 70%, var(--helix-primitive-color-violet-500) 0 26%, transparent 27%)',
  'radial-gradient(circle at 60% 15%, var(--helix-primitive-color-orange-400) 0 13%, transparent 14%)',
  'var(--helix-color-fill-page)',
].join(', ');

// Glass sits with color (owner 2026-12-28): it is a color treatment, page fill at opacity.glass over a blurred backdrop.
function GlassSection() {
  return (
    <div>
      <SectionHead title="Glass" />
      <p style={{ fontSize: 13, color: 'var(--helix-color-text-neutral-light)', margin: '0 0 var(--helix-spacing-m)' }}>
        A floating layer over content that moves or has color (sticky header, Toast, Popover, Menu, Modal backdrop): color.fill.page at
        opacity.glass over a backdrop blurred by blur.glass. Not for static cards on a plain page, where there is nothing to blur (ADR-002 › Glass).
      </p>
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
  );
}
