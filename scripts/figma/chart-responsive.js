/**
 * Chart — make every variant's plot stretch like the code does, wider AND taller (owner 2026-12-15).
 *
 * In code the ECharts canvas fills its container: grid lines and the x-axis grow, bars/lines/points spread
 * proportionally in both directions, y-axis labels stay on the left, the donut stays centred. Run in Figma through
 * use_figma (one or two TYPES per call — the whole set at once times out). Idempotent: a canvas already FILL in both
 * directions is skipped.
 *
 *   variant (COMPONENT)     height FIXED, so an instance can be resized taller
 *   chart-canvas            FILL horizontal and vertical
 *   split-line / x-axis     STRETCH along the line, SCALE across it (grid lines spread evenly)
 *   line / area / bar / segment   SCALE both ways
 *   slice (donut)           CENTER both ways
 *   axis-label / point      wrapped in a "{name}-anchor" frame (SCALE; y-axis labels MIN horizontally) with the node
 *                           CENTER inside — it moves with its category/value without growing
 *   chart-pointer (hover)   STRETCH both ways, layout NONE; the tooltip sits in an anchor (SCALE, STRETCH vertically)
 *                           and ChartTooltip's own chart-tooltip-line is layoutAlign STRETCH, so the dashed line
 *                           always runs the plot's full height
 */
const TYPES = ['line', 'area', 'bar', 'stacked-bar', 'donut', 'timeline'];
const s = await figma.getNodeByIdAsync('578:199'); // Chart COMPONENT_SET

// ChartTooltip's pointer line follows the tooltip's height
for (const v of (await figma.getNodeByIdAsync('711:2994')).children)
  for (const l of v.findAll(n => n.name === 'chart-tooltip-line')) if (l.parent.layoutMode === 'HORIZONTAL') l.layoutAlign = 'STRETCH';

const wrap = n => {
  const p = n.parent, i = p.children.indexOf(n), a = figma.createFrame(); a.name = n.name + '-anchor'; a.fills = []; a.clipsContent = false;
  p.insertChild(i, a); a.x = n.x; a.y = n.y; a.resize(Math.max(n.width, 0.01), Math.max(n.height, 0.01)); a.appendChild(n); n.x = 0; n.y = 0; return a;
};
let done = 0;
for (const v of s.children.filter(v => TYPES.includes(v.variantProperties.variant))) {
  const cv = v.findOne(n => n.name === 'chart-canvas');
  if (!cv || (cv.layoutSizingHorizontal === 'FILL' && cv.layoutSizingVertical === 'FILL')) continue;
  const xa = cv.children.find(n => n.name === 'x-axis'); const plotL = xa ? xa.x : 48, axisY = xa ? xa.y : 252;
  for (const n of [...cv.children]) {
    const k = n.name;
    if (k === 'split-line' || k === 'x-axis') n.constraints = n.width > n.height ? { horizontal: 'STRETCH', vertical: 'SCALE' } : { horizontal: 'SCALE', vertical: 'STRETCH' };
    else if (k === 'line' || k === 'area' || k === 'bar' || k === 'segment') n.constraints = { horizontal: 'SCALE', vertical: 'SCALE' };
    else if (k === 'slice') n.constraints = { horizontal: 'CENTER', vertical: 'CENTER' };
    else if (k === 'axis-label') {
      const yAxis = n.x + n.width <= plotL + 1 && n.y < axisY;
      const a = wrap(n); a.constraints = { horizontal: yAxis ? 'MIN' : 'SCALE', vertical: 'SCALE' };
      n.constraints = { horizontal: yAxis ? 'MIN' : 'CENTER', vertical: 'CENTER' };
    }
    else if (k === 'point') { const a = wrap(n); a.constraints = { horizontal: 'SCALE', vertical: 'SCALE' }; n.constraints = { horizontal: 'CENTER', vertical: 'CENTER' }; }
    else if (k === 'chart-pointer') {
      n.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
      const tt = n.children.find(c => c.name === 'chart-tooltip'); const tx = tt.x, ty = tt.y;
      n.layoutMode = 'NONE'; tt.x = tx; tt.y = ty;
      const a = wrap(tt); a.constraints = { horizontal: 'SCALE', vertical: 'STRETCH' }; tt.constraints = { horizontal: 'MIN', vertical: 'STRETCH' };
    }
  }
  v.primaryAxisSizingMode = 'FIXED';
  cv.layoutSizingHorizontal = 'FILL'; cv.layoutSizingVertical = 'FILL'; done++;
}
return { done };
