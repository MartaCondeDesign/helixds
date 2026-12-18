/**
 * verify:no-dashes — no em dash (—) or en dash (–) as a separator in any text Storybook shows (owner's rule
 * 2026-12-16). Checks every string, template and JSX text in the stories, the component .doc.ts files and the
 * JSDoc of the .types.ts files (the props table). Hyphens in names stay (ADR-005 › Status, pre-commit); a lone "—" as an
 * empty cell ("no value") is allowed. Also reads quality/agent-timeline.html, the page `pnpm eval:speed` generates for
 * Metrics/AI/Speed › Timeline. Code comments aren't shown, so they aren't checked.
 *
 * Write a colon, a comma or parentheses instead: "8 criteria (real checks in a browser) plus Figma".
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(__dirname, '..');
const dirs = ['apps/storybook/stories', 'apps/storybook/.storybook', 'packages/core/src'];
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? walk(p) : /\.(tsx?|mdx)$/.test(e.name) ? [p] : [];
});
const files = dirs.flatMap(d => walk(path.join(root, d))).filter(f => !f.endsWith('.mdx'));
const DASH = /[—–]/;
const lone = (t: string) => /^[\s'"`]*[—–][\s'"`]*$/.test(t);
const problems: string[] = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  if (!DASH.test(src)) continue;
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const at = (pos: number) => `${path.relative(root, f)}:${sf.getLineAndCharacterOfPosition(pos).line + 1}`;
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node)
      || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
      const t = node.getText(sf).replace(/^[}'"`]|\$\{$|['"`]$/g, '');
      if (DASH.test(t) && !lone(t)) problems.push(`${at(node.getStart(sf))}  ${t.trim().slice(0, 110)}`);
    }
    if (f.endsWith('.types.ts')) {
      for (const r of ts.getLeadingCommentRanges(src, node.getFullStart()) ?? []) {
        const c = src.slice(r.pos, r.end);
        if (c.startsWith('/**') && DASH.test(c)) problems.push(`${at(r.pos)}  JSDoc: ${c.split('\n').find(l => DASH.test(l))!.trim().slice(0, 100)}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}
const timeline = 'quality/agent-timeline.html';
if (fs.existsSync(path.join(root, timeline))) {
  const html = fs.readFileSync(path.join(root, timeline), 'utf8');
  // a lone dash is an empty cell: <td>—</td>, or '—' in the page's script
  for (const m of html.matchAll(/(?<![>'])[—–]|[—–](?![<'])/g)) problems.push(`${timeline}  …${html.slice(Math.max(0, m.index - 50), m.index + 50).replace(/\s+/g, ' ')}…`);
}
const unique = [...new Set(problems)];
if (unique.length) {
  console.error(`❌ verify:no-dashes — ${unique.length} text(s) Storybook shows use a dash (— or –) as a separator. Use a colon, a comma or parentheses:\n`);
  for (const p of unique) console.error(`   ${p}`);
  process.exit(1);
}
console.log('✅ verify:no-dashes — no em or en dash in any text Storybook shows');
