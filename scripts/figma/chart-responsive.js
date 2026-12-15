/**
 * Chart — make every variant's plot stretch like the code does (owner 2026-12-15).
 *
 * In code the ECharts canvas fills its container: grid lines and the x-axis grow, bars/lines/points spread
 * proportionally, y-axis labels stay on the left, the donut stays centred. Run in Figma through use_figma
 * (one TYPES group per call — the whole set at once times out). Idempotent: a canvas already set to FILL is skipped.
 *
 *   chart-canvas            FILL (the component is FIXED 560; an instance resized wider stretches it)
 *   split-line / x-axis     STRETCH (horizontal lines), SCALE (vertical ones)
 *   line / area / bar / segment   SCALE
 *   slice (donut)           CENTER
 *   y-axis label            MIN (stays left of the plot)
 *   x-axis label / point    wrapped in a "{name}-anchor" frame (SCALE) with the node CENTER inside — it moves with its
 *                           category without growing
 *   chart-pointer (hover)   STRETCH, layout NONE, tooltip wrapped in an anchor (MIN) so it stays on its category
 */
const TYPES = ['line', 'area', 'bar', 'stacked-bar', 'donut', 'timeline'];
const s = await figma.getNodeByIdAsync('578:199'); // Chart COMPONENT_SET
const anchor = (n, inner) => {
  const p = n.parent, i = p.children.indexOf(n), a = figma.createFrame(); a.name = n.name + '-anchor'; a.fills = []; a.clipsContent = false;
  p.insertChild(i, a); a.x = n.x; a.y = n.y; a.resize(Math.max(n.width, 0.01), Math.max(n.height, 0.01));
  a.appendChild(n); n.x = 0; n.y = 0; n.constraints = { horizontal: inner, vertical: 'MIN' }; a.constraints = { horizontal: 'SCALE', vertical: 'MIN' }; return a;
};
let done = 0;
for (const v of s.children.filter(v => TYPES.includes(v.variantProperties.variant))) {
  const cv = v.findOne(n => n.name === 'chart-canvas'); if (!cv || cv.layoutSizingHorizontal === 'FILL') continue;
  const xa = cv.children.find(n => n.name === 'x-axis'); const plotL = xa ? xa.x : 48, axisY = xa ? xa.y : 252;
  for (const n of [...cv.children]) {
    const k = n.name;
    if (k === 'split-line' || k === 'x-axis') n.constraints = { horizontal: n.width > n.height ? 'STRETCH' : 'SCALE', vertical: 'MIN' };
    else if (k === 'line' || k === 'area' || k === 'bar' || k === 'segment') n.constraints = { horizontal: 'SCALE', vertical: 'MIN' };
    else if (k === 'slice') n.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
    else if (k === 'axis-label') { if (n.x + n.width <= plotL + 1 && n.y < axisY) n.constraints = { horizontal: 'MIN', vertical: 'MIN' }; else anchor(n, 'CENTER'); }
    else if (k === 'point') anchor(n, 'CENTER');
    else if (k === 'chart-pointer') {
      n.constraints = { horizontal: 'STRETCH', vertical: 'MIN' };
      const tt = n.children.find(c => c.name === 'chart-tooltip'); const tx = tt.x, ty = tt.y;
      n.layoutMode = 'NONE'; tt.x = tx; tt.y = ty; anchor(tt, 'MIN');
    }
  }
  cv.layoutSizingHorizontal = 'FILL'; done++;
}
return { done };
