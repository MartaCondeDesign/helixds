#!/usr/bin/env node
/**
 * Where does an agent session spend its time? Reads Claude Code transcripts (one .jsonl per session,
 * ~/.claude/projects/<project>/) and draws one row per session, as a timeline of what the agent did:
 * reading rules, reading the component, writing, validating (pass / fail), Figma, other tools, and the
 * gaps where the model is composing with no tool running. Idea: Nathan Curtis's per-session timing of
 * spec-first component authoring — measure what every session reloads before optimizing prompts.
 *
 *   pnpm eval:timeline [--dir <transcripts dir> | --match <text>] [--since YYYY-MM-DD] [--limit N]
 *                      [--out <file.html>] [--json] [--no-subagents]
 *
 *   --match helix   search every folder in ~/.claude/projects for sessions that mention "helix"
 *
 * Default dir: ~/.claude/projects/<cwd with / → ->. Default out: evals/traces/timeline/index.html
 * (git-ignored, like the hook traces). Never reads tool output contents, only names, paths and timing.
 */
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname, basename, resolve } from 'node:path';
import { homedir } from 'node:os';

const args = process.argv.slice(2);
const arg = flag => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const repo = resolve(dirname(new URL(import.meta.url).pathname), '..');
const dir = arg('--dir') ?? join(homedir(), '.claude', 'projects', process.cwd().replace(/[/.]/g, '-'));
const since = arg('--since');
const out = arg('--out') ?? join(repo, 'evals', 'traces', 'timeline', 'index.html');
const withSubagents = !args.includes('--no-subagents');
const match = arg('--match');
const limit = Number(arg('--limit') ?? 30);

// ── Categories ────────────────────────────────────────────────────────────────────────────────────
export const CATEGORIES = {
  rules:     { label: 'Reads rules (CLAUDE.md, skills, ADR, maps)', color: '#7c5cff' },
  component: { label: 'Reads component (contract, types, tokens, code)', color: '#3b82f6' },
  write:     { label: 'Writes / edits', color: '#10b981' },
  pass:      { label: 'Validation ✓', color: '#84cc16' },
  fail:      { label: 'Validation ✗ / hook block', color: '#ef4444' },
  figma:     { label: 'Figma', color: '#f59e0b' },
  other:     { label: 'Other tools (shell, search, web, agents)', color: '#94a3b8' },
  think:     { label: 'Composing — no tool running', color: '#e2e8f0' },
};

const RULE_PATH = /(CLAUDE\.md|AGENTS\.md|llms\.txt|\.ai\/(skills|maps|memory)\/|\.claude\/skills\/|docs\/ADR\/|SKILL\.md|figma-conversion\.json|component\.schema\.json)/;
const COMPONENT_PATH = /(contracts\/|\.types\.ts|tokens(\.dark)?\.json|packages\/core\/src\/|\.stories\.tsx|\.doc\.ts|manifest\.json)/;
const VALIDATE_CMD = /\b(pnpm|npm|npx)\s+(run\s+)?(verify[:\w-]*|lint[:\w-]*|a11y|test[:\w-]*|helix\s+validate|typecheck|tsc|figma:audit)|\btsc\b|\bvitest\b|\beslint\b/;

export function classify(name, input = {}) {
  const path = input.file_path ?? input.path ?? input.notebook_path ?? '';
  if (name.startsWith('mcp__Figma__') || name === 'use_figma') return 'figma';
  if (/helix_get_contract|helix_search_tokens|helix_list_components/.test(name)) return 'component';
  if (/helix_get_pattern|helix_get_archetype/.test(name) || name === 'Skill') return 'rules';
  if (/helix_validate_snippet/.test(name)) return 'validate';
  if (['Edit', 'Write', 'NotebookEdit', 'MultiEdit'].includes(name)) return 'write';
  if (['Read', 'Grep', 'Glob'].includes(name)) {
    const target = `${path} ${input.pattern ?? ''} ${input.glob ?? ''}`;
    if (RULE_PATH.test(target)) return 'rules';
    if (COMPONENT_PATH.test(target)) return 'component';
    return 'other';
  }
  if (name === 'Bash') {
    const cmd = input.command ?? '';
    if (VALIDATE_CMD.test(cmd)) return 'validate';
    if (/(^|\s)(cat|head|tail|sed -n|less|wc)\b/.test(cmd) && RULE_PATH.test(cmd)) return 'rules';
    if (/(^|\s)(cat|head|tail|sed -n|less)\b/.test(cmd) && COMPONENT_PATH.test(cmd)) return 'component';
    if (/(>|tee|sed -i)/.test(cmd) && /packages\/|contracts\/|apps\//.test(cmd)) return 'write';
    return 'other';
  }
  return 'other';
}

const short = (name, input = {}) => {
  const p = input.file_path ?? input.path ?? '';
  if (p) return `${name} ${p.replace(repo + '/', '').replace(homedir(), '~')}`;
  if (input.command) return `${name}: ${input.command.split('\n')[0].slice(0, 90)}`;
  if (input.skill) return `Skill ${input.skill}`;
  if (input.description) return `${name}: ${input.description}`;
  return name;
};

// ── Parse one transcript into spans ───────────────────────────────────────────────────────────────
export function parseTranscript(text) {
  const lines = text.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const msgs = lines.filter(l => (l.type === 'assistant' || l.type === 'user') && l.timestamp && l.message);
  const uses = new Map();     // tool_use_id → { name, input, start }
  const spans = [];
  const prompts = [];
  let firstWrite = null;
  let outputTokens = 0;
  let lastEvent = null;      // when the agent was last waiting on something (prompt or tool result)
  for (const m of msgs) {
    const t = Date.parse(m.timestamp);
    const content = Array.isArray(m.message.content) ? m.message.content : [{ type: 'text', text: m.message.content }];
    if (m.type === 'user') {
      const human = content.some(b => b.type === 'text') && !content.some(b => b.type === 'tool_result');
      if (human && !m.isSidechain && m.origin?.kind !== 'task-notification') prompts.push({ t, text: String(content.find(b => b.type === 'text')?.text ?? '').slice(0, 120) });
      for (const b of content) {
        if (b.type !== 'tool_result') continue;
        const u = uses.get(b.tool_use_id);
        if (!u) continue;
        let cat = u.cat;
        const resultText = Array.isArray(b.content) ? b.content.map(c => c.text ?? '').join(' ') : String(b.content ?? '');
        const hookBlock = /PreToolUse|PostToolUse|hook.*(block|denied)|blocked by hook/i.test(resultText) && b.is_error;
        if (cat === 'validate') cat = b.is_error || /\b(FAIL|✗|failed|error TS|problems? \()/.test(resultText) ? 'fail' : 'pass';
        else if (hookBlock) cat = 'fail';
        spans.push({ cat, start: u.start, end: Math.max(t, u.start + 300), label: u.label, error: !!b.is_error });
        if (cat === 'write' && firstWrite === null) firstWrite = u.start;
        uses.delete(b.tool_use_id);
      }
      lastEvent = t;
    } else {
      outputTokens += m.message.usage?.output_tokens ?? 0;
      for (const b of content) {
        if (b.type !== 'tool_use') continue;
        if (lastEvent !== null && t - lastEvent > 1000) spans.push({ cat: 'think', start: lastEvent, end: t, label: 'composing' });
        lastEvent = t;
        const cat = classify(b.name, b.input);
        uses.set(b.id, { name: b.name, cat, start: t, label: short(b.name, b.input) });
      }
      // text-only reply (end of turn): composing up to it
      if (!content.some(b => b.type === 'tool_use') && lastEvent !== null && t - lastEvent > 1000) {
        spans.push({ cat: 'think', start: lastEvent, end: t, label: 'composing reply' });
        lastEvent = null;
      }
    }
  }
  // tool calls still open at the end (interrupted)
  const lastT = msgs.length ? Date.parse(msgs.at(-1).timestamp) : 0;
  for (const u of uses.values()) spans.push({ cat: u.cat === 'validate' ? 'fail' : u.cat, start: u.start, end: Math.max(lastT, u.start + 300), label: `${u.label} (no result)` });
  spans.sort((a, b) => a.start - b.start);
  return { spans, prompts, firstWrite, outputTokens, start: msgs.length ? Date.parse(msgs[0].timestamp) : 0, end: lastT };
}

// ── Collect sessions ──────────────────────────────────────────────────────────────────────────────
function transcriptFiles() {
  // --match <text>: every project folder under ~/.claude/projects, keeping the sessions whose folder name
  // or transcript mentions <text> (case-insensitive) — sessions from the desktop app live in scratch folders.
  if (match) {
    const root = join(homedir(), '.claude', 'projects');
    const needle = match.toLowerCase();
    const files = [];
    for (const d of readdirSync(root)) {
      const full = join(root, d);
      if (!statSync(full).isDirectory()) continue;
      for (const f of readdirSync(full).filter(f => f.endsWith('.jsonl'))) {
        const path = join(full, f);
        if (d.toLowerCase().includes(needle) || readFileSync(path, 'utf8').toLowerCase().includes(needle)) files.push({ dir: full, f });
      }
    }
    return files;
  }
  if (!existsSync(dir)) { console.error(`No transcripts at ${dir} — try --match helix to search every project folder`); process.exit(1); }
  return readdirSync(dir).filter(f => f.endsWith('.jsonl')).map(f => ({ dir, f }));
}

function collect() {
  const rows = [];
  for (const { dir, f } of transcriptFiles()) {
    const id = basename(f, '.jsonl');
    const parsed = parseTranscript(readFileSync(join(dir, f), 'utf8'));
    if (!parsed.spans.length) continue;
    if (since && new Date(parsed.start).toISOString().slice(0, 10) < since) continue;
    rows.push({ id, kind: 'session', title: parsed.prompts[0]?.text ?? id, ...parsed });
    const subDir = join(dir, id, 'subagents');
    if (withSubagents && existsSync(subDir)) {
      for (const s of readdirSync(subDir).filter(s => s.endsWith('.jsonl'))) {
        const sub = parseTranscript(readFileSync(join(subDir, s), 'utf8'));
        if (!sub.spans.length) continue;
        let title = basename(s, '.jsonl');
        const meta = join(subDir, s.replace('.jsonl', '.meta.json'));
        if (existsSync(meta)) { try { const m = JSON.parse(readFileSync(meta, 'utf8')); title = m.description ?? m.agentType ?? title; } catch {} }
        rows.push({ id: `${id}/${basename(s, '.jsonl')}`, kind: 'subagent', parent: id, title: `↳ ${title}`, ...sub });
      }
    }
  }
  rows.sort((a, b) => a.start - b.start);
  // keep the most recent --limit sessions (default 30), with their subagents
  const sessions = rows.filter(r => r.kind === 'session').slice(-limit).map(r => r.id);
  return rows.filter(r => sessions.includes(r.kind === 'session' ? r.id : r.parent));
}

export function summarize(row) {
  const by = Object.fromEntries(Object.keys(CATEGORIES).map(k => [k, 0]));
  for (const s of row.spans) by[s.cat] += s.end - s.start;
  const total = row.end - row.start;
  const active = Object.values(by).reduce((a, b) => a + b, 0);
  // Priming = active time (tools + composing, never waits for the human) before the first write
  const fw = row.firstWrite;
  const priming = fw ? row.spans.filter(s => s.start < fw).reduce((a, s) => a + Math.min(s.end, fw) - s.start, 0) : null;
  const reads = new Map();
  for (const s of row.spans.filter(s => s.cat === 'rules' || s.cat === 'component')) reads.set(s.label, (reads.get(s.label) ?? 0) + 1);
  const rereads = [...reads].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
  const fails = row.spans.filter(s => s.cat === 'fail').length;
  return { total, active, by, priming, rereads, fails, calls: row.spans.filter(s => s.cat !== 'think').length };
}

// ── Render ────────────────────────────────────────────────────────────────────────────────────────
const fmt = ms => ms == null ? '—' : ms < 60000 ? `${Math.round(ms / 1000)}s` : `${Math.floor(ms / 60000)}m ${String(Math.round(ms % 60000 / 1000)).padStart(2, '0')}s`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function render(rows) {
  const W = 1100, labelW = 300, rowH = 30, barH = 18;
  // Each row's time is relative to its own start (like Nathan's chart): compare sessions, not clocks.
  // Idle time between turns (waiting for the human) is cut: each prompt starts a new segment.
  const lay = rows.map(r => {
    // compress gaps > 60s where nothing runs (human away)
    let offset = 0, last = r.start;
    const mapped = r.spans.map(s => {
      if (s.start - last > 60000) offset += s.start - last - 2000;
      last = Math.max(last, s.end);
      return { ...s, x0: s.start - r.start - offset, x1: s.end - r.start - offset };
    });
    const firstWrite = r.firstWrite ? mapped.find(s => s.start === r.firstWrite)?.x0 : null;
    return { r, mapped, span: Math.max(1, ...mapped.map(s => s.x1)), firstWrite };
  });
  const maxSpan = Math.max(...lay.map(l => l.span));
  const scale = (W - labelW - 20) / maxSpan;
  const ticks = [];
  const step = maxSpan > 20 * 60000 ? 5 * 60000 : maxSpan > 5 * 60000 ? 60000 : 30000;
  for (let t = 0; t <= maxSpan; t += step) ticks.push(t);
  const H = 40 + lay.length * rowH + 20;
  const svgRows = lay.map((l, i) => {
    const y = 40 + i * rowH;
    const bars = l.mapped.map(s => `<rect x="${labelW + s.x0 * scale}" y="${y + (rowH - barH) / 2}" width="${Math.max(1.5, (s.x1 - s.x0) * scale)}" height="${barH}" fill="${CATEGORIES[s.cat].color}"${s.cat === 'think' ? ' fill-opacity="0.9" stroke="#cbd5e1" stroke-width="0.5"' : ''}><title>${esc(CATEGORIES[s.cat].label)} · ${fmt(s.end - s.start)}\n${esc(s.label)}</title></rect>`).join('');
    const fw = l.firstWrite != null ? `<line x1="${labelW + l.firstWrite * scale}" x2="${labelW + l.firstWrite * scale}" y1="${y + 2}" y2="${y + rowH - 2}" stroke="#0f172a" stroke-width="2"/>` : '';
    return `<text x="${labelW - 8}" y="${y + rowH / 2 + 4}" text-anchor="end" font-size="12" fill="#334155">${esc(l.r.title.slice(0, 44))}${l.r.title.length > 44 ? '…' : ''}</text>${bars}${fw}`;
  }).join('');
  const svgTicks = ticks.map(t => `<line x1="${labelW + t * scale}" x2="${labelW + t * scale}" y1="30" y2="${H - 15}" stroke="#f1f5f9"/><text x="${labelW + t * scale}" y="24" font-size="11" text-anchor="middle" fill="#64748b">${fmt(t)}</text>`).join('');
  const legend = Object.values(CATEGORIES).map(c => `<span class="key"><i style="background:${c.color}"></i>${esc(c.label)}</span>`).join('') + `<span class="key"><i style="background:#0f172a;width:3px"></i>First write (end of priming)</span>`;

  const table = rows.map(r => {
    const s = summarize(r);
    const pct = k => s.active ? `${Math.round(s.by[k] / s.active * 100)}%` : '—';
    return `<tr><td>${esc(r.title.slice(0, 60))}</td><td>${fmt(s.active)}</td><td>${fmt(s.priming)}</td><td>${pct('rules')}</td><td>${pct('component')}</td><td>${pct('write')}</td><td>${pct('pass')} / ${pct('fail')}</td><td>${pct('figma')}</td><td>${pct('think')}</td><td>${s.fails}</td><td>${s.rereads.slice(0, 3).map(([l, n]) => `${esc(l.replace(/^\w+ /, ''))} ×${n}`).join('<br>') || '—'}</td></tr>`;
  }).join('');

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Helix · agent session timeline</title>
<style>body{font:14px/1.45 system-ui,sans-serif;color:#0f172a;margin:32px;background:#fff}h1{font-size:20px;margin:0 0 4px}p.sub{color:#64748b;margin:0 0 20px}
.legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0 12px;font-size:12px;color:#334155}.key{display:inline-flex;align-items:center;gap:6px}.key i{display:inline-block;width:12px;height:12px;border-radius:2px}
table{border-collapse:collapse;margin-top:24px;font-size:12px}th,td{border-bottom:1px solid #e2e8f0;padding:6px 10px;text-align:left;vertical-align:top}th{color:#64748b;font-weight:600}</style></head><body>
<h1>Where agent sessions spend their time</h1>
<p class="sub">${rows.length} row(s) from ${esc(match ? `sessions mentioning "${match}"` : dir.replace(homedir(), "~"))} · each row starts at its own first prompt; waits for the human over 60 s are cut · hover a bar for the call</p>
<div class="legend">${legend}</div>
<svg width="${W}" height="${H}" font-family="system-ui,sans-serif">${svgTicks}${svgRows}</svg>
<table><thead><tr><th>Session</th><th>Active time</th><th>Priming<br>(to 1st write)</th><th>Rules</th><th>Component</th><th>Write</th><th>Valid. ✓ / ✗</th><th>Figma</th><th>Composing</th><th>Fails</th><th>Re-read most</th></tr></thead><tbody>${table}</tbody></table>
</body></html>`;
}

// ── Main ──────────────────────────────────────────────────────────────────────────────────────────
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const rows = collect();
  if (args.includes('--json')) {
    console.log(JSON.stringify(rows.map(r => ({ id: r.id, kind: r.kind, title: r.title, ...summarize(r) })), null, 2));
  } else {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, render(rows));
    for (const r of rows) {
      const s = summarize(r);
      const top = Object.entries(s.by).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${fmt(v)}`).join(' · ');
      console.log(`${r.kind === 'subagent' ? '  ' : ''}${r.title.slice(0, 60)}\n   active ${fmt(s.active)} · priming ${fmt(s.priming)} · ${s.calls} calls · ${s.fails} fails\n   ${top}`);
    }
    console.log(`\n→ ${out}`);
  }
}
