/** Machine-readable component documentation for the Helix Chart. */
import type { ComponentDoc } from '../../lib/component-doc';

export const doc: ComponentDoc = {
  name: 'Chart',
  purpose: 'Visualizes a metric with a token-branded, accessible chart so people can understand trends, comparisons, composition, or events.',
  contract: 'contracts/components/Chart.json',
  a11y: [
    'The canvas is exposed as role="img" named by label (plus description when given).',
    'Every chart renders a source-data table (chart-data) so the values are reachable without the visual.',
    'Never rely on series color alone: pair precise audit values with a Table.',
    'With two or more series the legend entries are toggle buttons (aria-pressed): Tab to reach them, Space/Enter to show or hide a series. A hidden series keeps its swatch; only its name turns gray (text-disabled).',
  ],
  variants: [
    { name: 'line', description: 'Trend of one or more series over ordered categories.' },
    { name: 'area', description: 'Trend with filled area: emphasizes volume over time.' },
    { name: 'bar', description: 'Comparison between categories.' },
    { name: 'stacked-bar', description: 'Composition of a total across categories.' },
    { name: 'donut', description: 'Part-to-whole of a single series: six categories at most.' },
    { name: 'timeline', description: 'Discrete events over time, unsmoothed.' },
  ],
  sizes: [],
  features: [
    'Series colors, axes and typography resolve from --helix-* tokens at render time: light and dark follow the theme',
    'null values leave a gap instead of plotting zero',
    'Resizes with its container',
    'Legend with square swatches: entries toggle their series on and off when there are two or more',
  ],
  examples: [
    { label: 'Line', code: `<Chart variant="line" label="Weekly sign-ups" categories={['Mon', 'Tue', 'Wed']} series={[{ name: 'Sign-ups', data: [12, 18, 15] }]} />` },
    { label: 'Donut', code: `<Chart variant="donut" label="Traffic by source" categories={['Search', 'Direct', 'Social']} series={[{ name: 'Visits', data: [52, 31, 17] }]} />` },
  ],
};
