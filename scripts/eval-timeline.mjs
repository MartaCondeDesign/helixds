#!/usr/bin/env node
/**
 * Where does an agent session spend its time? Reads Claude Code transcripts (one .jsonl per session,
 * ~/.claude/projects/<project>/) and draws one block per session, in the style of Nathan Curtis's
 * per-session timing of spec-first component authoring:
 *
 *   Priming        every read before the first write, one marker per read, shaped by what it read
 *                  (skills & rules · references & guides · schema types · tokens · existing specs ·
 *                  conventions · existing code · other)
 *   Writes         one tag per write — <file letter>W<n> for a new file, <letter>F<n> for a correction to a
 *                  file already written — and hatched bars where the model composes with no tool running
 *   Checks · Figma ✓ / ✗ pills for every validation (verify:*, lint, a11y, tests, tsc, hooks) and Figma call
 *   Output review  reads after the first write
 *
 * Header: component · clock · session · TTFW (active time to first write) · response (active time) · errors.
 * Clean time only: every wait for the person is cut — between turns, a permission prompt (a call the person
 * approved by hand counts only as long as that tool usually runs), a question to them, any stretch over 15 s with
 * nothing running. The axis and every number (TTFW, response) are the agent's own working time.
 *
 *   pnpm eval:timeline [--dir <transcripts dir> | --match <text>] [--since YYYY-MM-DD] [--limit N]
 *                      [--out <file.html>] [--json] [--record] [--subagents] [--components] [--max-minutes N] [--debug]
 *
 *   --match helix   search every folder in ~/.claude/projects for sessions that mention "helix"
 *   --components    one row per Helix component built (a new contract or a new file in
 *                   packages/core/src/components/<Name>/), its consecutive turns merged
 *   --explain <Name> why that build took so long: time by activity, longest calls, failed checks,
 *                   corrections and re-reads (implies --components)
 *   --record        add the builds to quality/agent-speed.json (Storybook → Metrics/AI/Speed)
 *   --debug         list the tool calls it could not classify (the grey markers)
 *
 * Default dir: ~/.claude/projects/<cwd with / and . → ->. Default out: evals/traces/timeline/index.html
 * (git-ignored). Reads tool names, paths, commands and timing — never tool output beyond pass/fail.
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
const withSubagents = args.includes('--subagents');
const match = arg('--match');
const recording = args.includes('--record');
// The HTML report shows the latest 30 rows; --record keeps every build it finds, or the oldest ones are lost for good.
const limit = Number(arg('--limit') ?? (recording ? Infinity : 30));
const debug = args.includes('--debug');
const explain = arg('--explain');
const onlyComponents = args.includes('--components') || !!explain;
const maxMinutes = Number(arg('--max-minutes') ?? 45);
const PX_PER_MIN = 400; // opens at the closest zoom; zoom out by hand (owner 2026-12-16)
const MAX_CALL = 5 * 60000; // a call that runs longer (a dev server, a watcher) counts as 5 min on the axis

// ── What a read is ────────────────────────────────────────────────────────────────────────────────
export const READS = {
  skills:      { label: 'Skills & rules',            shape: 'circle',   color: '#3b82f6' },
  refs:        { label: 'References & guides',       shape: 'triangle', color: '#22a06b' },
  schema:      { label: 'Schema types',              shape: 'square',   color: '#a855f7' },
  tokens:      { label: 'Tokens, variables & library data', shape: 'diamond', color: '#ec4899' },
  specs:       { label: 'Existing specs (contracts)', shape: 'star',    color: '#f04b23' },
  conventions: { label: 'Conventions',               shape: 'hexagon',  color: '#e8891c' },
  code:        { label: 'Existing code & stories',   shape: 'ring',     color: '#cbd5e1' },
  other:       { label: 'Other (shell, search, web)', shape: 'dot',     color: '#6b7280' },
};

const P = {
  skills: /(CLAUDE\.md|AGENTS\.md|SKILL\.md|llms\.txt|\.ai\/skills\/|\.claude\/skills\/|\/skills\/)/i,
  refs: /(docs\/ADR\/|\.ai\/maps\/(patterns|archetypes)\/|README\.md|figma-map\.md|docs\/|\.ai\/maps\/figma-conversion\.md|ADR-\d)/i,
  schema: /(\.schema\.json|\.types\.ts|figma-conversion\.json|types\.ts\b|\.d\.ts)/i,
  tokens: /(tokens(\.dark)?\.json|helix\.resolver\.json|helix\.css|packages\/tokens\/|figma-props\.json|component-token-exceptions)/i,
  specs: /(contracts\/|manifest\.json|\.doc\.ts|figma-sync\.json)/i,
  conventions: /(prop-map\.md|\.ai\/memory\/|\.ai\/maps\/|eslint|\.storybook\/|storybook-prop-order|\.claude\/settings)/i,
  code: /(packages\/|apps\/|scripts\/|\.(tsx?|css|mjs|jsx?)\b)/i,
};
export function readKind(target) {
  for (const k of ['skills', 'schema', 'tokens', 'specs', 'conventions', 'refs', 'code']) if (P[k].test(target)) return k;
  return 'other';
}

const READ_TOOLS = /^(Read|Grep|Glob|LS|View|view|read_file|read|cat|list_files|search_files|NotebookRead)$|__(read|view|get_file|read_file|list|search)/i;
const WRITE_TOOLS = /^(Edit|Write|MultiEdit|NotebookEdit|create_file|write_file|str_replace|str_replace_based_edit_tool|apply_patch|replace)$|__(write|edit|create_file|str_replace)/i;
const CHECK_CMD = /\b(pnpm|npm|npx|yarn)\s+(-s\s+)?(run\s+)?(verify[:\w-]*|lint[:\w-]*|a11y[^\n;&|]*|test[:\w-]*|helix\s+validate|typecheck|tsc|eval[:\w-]*|figma:[\w-]*audit[\w-]*)|\btsc\b|\bvitest\b|\beslint\b|\bplaywright test\b/;

const CHECK_ABBR = [
  [/verify:types/, 'ty'], [/verify:stable/, 'st'], [/verify:contract/, 'co'], [/verify:icons/, 'ic'],
  [/verify:tokens|verify:dtcg/, 'tk'], [/verify:props|figma:props/, 'pr'], [/verify:archetypes/, 'ar'],
  [/verify:field/, 'fs'], [/verify:storybook-tokens/, 'sb'], [/verify:[\w-]+/, 've'], [/lint/, 'li'], [/a11y/, 'a11y'],
  [/helix validate|helix_validate/, 'hv'], [/tsc|typecheck/, 'ts'], [/playwright|test-storybook/, 'pw'], [/test/, 'te'],
  [/eval/, 'ev'], [/audit/, 'au'],
];
const abbr = s => CHECK_ABBR.find(([re]) => re.test(s))?.[1] ?? 'ck';

const FILE_LETTER = [
  [/contracts\/components\/.*\.json$/, 'c'], [/\.types\.ts$/, 't'], [/\.stories\.tsx$/, 'y'], [/\.doc\.ts$/, 'd'],
  [/\.css$/, 's'], [/\.test\.|\.spec\./, 'e'], [/\.tsx$/, 'x'], [/tokens.*\.json$/, 'k'], [/\.md$/, 'm'], [/./, 'o'],
];
const fileLetter = p => FILE_LETTER.find(([re]) => re.test(p))?.[1] ?? 'o';
const pathsIn = cmd => cmd.match(/[\w@~.\/-]+\.(?:md|json|tsx?|css|mjs|jsx?|txt|ya?ml)\b/g) ?? [];

/** One tool call → { kind: read|write|check|figma|other, sub, target } */
export function classify(name, input = {}) {
  const path = String(input.file_path ?? input.path ?? input.notebook_path ?? input.filePath ?? '');
  if (/figma/i.test(name)) return { kind: 'figma', sub: /use_figma|send_code|generate/i.test(name) ? 'fg' : /screenshot/i.test(name) ? 'sh' : 'fr', target: `${name} ${input.description ?? ''}`.trim() };
  if (/helix_get_contract|helix_list_components/.test(name)) return { kind: 'read', sub: 'specs', target: name };
  if (/helix_search_tokens/.test(name)) return { kind: 'read', sub: 'tokens', target: name };
  if (/helix_get_pattern|helix_get_archetype/.test(name)) return { kind: 'read', sub: 'refs', target: name };
  if (/helix_validate_snippet/.test(name)) return { kind: 'check', sub: 'hv', target: name };
  if (name === 'Skill') return { kind: 'read', sub: 'skills', target: `Skill ${input.skill ?? ''}` };
  // an MCP tool named edit/write with no file (a chat's edit_message) writes no code
  if (WRITE_TOOLS.test(name) && (path || !name.startsWith('mcp__'))) return { kind: 'write', sub: fileLetter(path), target: path };
  if (READ_TOOLS.test(name)) {
    const target = `${path} ${input.pattern ?? ''} ${input.glob ?? ''}`.trim();
    return { kind: 'read', sub: readKind(target), target: target || name };
  }
  const cmd = String(input.command ?? input.cmd ?? '').replace(/^\s*cd\s+\S+\s*(&&|;)\s*/, '');
  if (cmd) {
    if (CHECK_CMD.test(cmd)) return { kind: 'check', sub: abbr(cmd), target: cmd };
    const files = pathsIn(cmd);
    if (/(\bsed -i\b|>\s*[\w.\/-]+\.\w+|\btee\b|cat\s*>)/.test(cmd) && files.length) return { kind: 'write', sub: fileLetter(files.at(-1)), target: files.at(-1) };
    if (files.length) return { kind: 'read', sub: readKind(files.join(' ')), target: cmd };
    if (/\bpnpm\s+(helix|contract|generate|docs:)/.test(cmd)) return { kind: 'read', sub: /tokens/.test(cmd) ? 'tokens' : 'specs', target: cmd };
    return { kind: 'read', sub: 'other', target: cmd };
  }
  return { kind: 'read', sub: 'other', target: name };
}

const shortPath = p => {
  const one = String(p).replace(/\s+/g, ' ').trim().split(repo + '/').join('').split(homedir()).join('~');
  // a bare path: drop the absolute prefix up to the repo folders; a command: keep it whole (one line)
  return /\s/.test(one) ? one : one.replace(/^.*?\/(packages|apps|contracts|scripts|docs|\.ai|\.claude|evals)\//, '$1/');
};

// ── Parse one transcript into events ──────────────────────────────────────────────────────────────
export function parseTranscript(text) {
  const lines = text.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const msgs = lines.filter(l => (l.type === 'assistant' || l.type === 'user') && l.timestamp && l.message);
  const open = new Map();
  const events = [];
  const gaps = [];      // model composing, no tool running
  const prompts = [];
  let last = null;
  for (const m of msgs) {
    const t = Date.parse(m.timestamp);
    const content = Array.isArray(m.message.content) ? m.message.content : [{ type: 'text', text: m.message.content }];
    if (m.type === 'user') {
      const results = content.filter(b => b.type === 'tool_result');
      if (!results.length && !m.isSidechain && !m.isMeta && m.origin?.kind !== 'task-notification') {
        const txt = String(content.find(b => b.type === 'text')?.text ?? '');
        if (txt && !txt.startsWith('<') && !txt.startsWith('This session is being continued')) prompts.push({ t, text: txt.slice(0, 140) });
      }
      for (const b of results) {
        const u = open.get(b.tool_use_id);
        if (!u) continue;
        const out = Array.isArray(b.content) ? b.content.map(c => c.text ?? '').join(' ') : String(b.content ?? '');
        const hookBlock = b.is_error && /hook|PreToolUse|PostToolUse|denied|blocked/i.test(out);
        let ok = !b.is_error;
        if (u.kind === 'check') ok = !b.is_error && !/\b(FAIL(ED)?|✗|❌|error TS\d|\d+ problems?|Command failed|exit code [1-9])/.test(out);
        // the person had to answer: a question, or a permission prompt they approved by hand (permissionDecision.source
        // 'user_…'). The call's time then includes their wait, which is cut (see compress).
        const asked = /AskUserQuestion|ExitPlanMode/.test(u.tool) || /^user/.test(String(m.permissionDecision?.source ?? ''));
        events.push({ ...u, end: Math.min(Math.max(t, u.t + 200), u.t + MAX_CALL), ok, hookBlock, asked, longRun: t - u.t > MAX_CALL });
        open.delete(b.tool_use_id);
      }
      last = t;
    } else {
      const uses = content.filter(b => b.type === 'tool_use');
      // The model writes a file's whole content before the Write/Edit call is sent, so the gap before a write is
      // drafting that file, not idle thinking.
      const drafting = uses.some(b => classify(b.name, b.input).kind === 'write');
      if (last !== null && t - last > 5000 && t - last < MAX_CALL) gaps.push({ t: last, end: t, draft: drafting });
      for (const b of uses) {
        const c = classify(b.name, b.input);
        open.set(b.id, { ...c, tool: b.name, t, msg: m.message.id, label: `${b.name} ${shortPath(c.target)}`.slice(0, 160) });
      }
      last = t;
    }
  }
  const lastT = msgs.length ? Date.parse(msgs.at(-1).timestamp) : 0;
  for (const u of open.values()) events.push({ ...u, end: u.t + 200, ok: false, interrupted: true });
  events.sort((a, b) => a.t - b.t);
  return { events, gaps, prompts, start: msgs.length ? Date.parse(msgs[0].timestamp) : 0, end: lastT };
}

// ── Collect sessions ──────────────────────────────────────────────────────────────────────────────
function transcriptFiles() {
  if (match) {
    const root = join(homedir(), '.claude', 'projects');
    const needle = match.toLowerCase();
    const files = [];
    for (const d of readdirSync(root)) {
      const full = join(root, d);
      if (!statSync(full).isDirectory()) continue;
      for (const f of readdirSync(full).filter(f => f.endsWith('.jsonl'))) {
        const path = join(full, f);
        // Recording goes by the project folder only: a session of another design system that mentions Helix isn't a Helix build.
        if (d.toLowerCase().includes(needle) || (!recording && readFileSync(path, 'utf8').toLowerCase().includes(needle))) files.push({ dir: full, f });
      }
    }
    return files;
  }
  if (!existsSync(dir)) { console.error(`No transcripts at ${dir} — try --match helix to search every project folder`); process.exit(1); }
  return readdirSync(dir).filter(f => f.endsWith('.jsonl')).map(f => ({ dir, f }));
}

function componentName(row) {
  for (const e of row.events) {
    if (e.kind !== 'write') continue;
    const m = String(e.target).match(/components\/([A-Z]\w+)[/.]/) ?? String(e.target).match(/contracts\/components\/(\w+)\.json/);
    if (m) return m[1];
  }
  const p = row.prompts[0]?.text ?? '';
  const m = p.match(/\b(?:component[e]?|componente)\s+([A-Z]\w+)/i) ?? p.match(/\b([A-Z][a-z]+(?:[A-Z][a-z]+)+)\b/);
  return m ? m[1] : (p.slice(0, 40) || 'session');
}

// One row per turn (a prompt from you → the agent's response), like Nathan's chart: a session that built
// half the system over 5 hours is many rows, not one. Resumed / forked sessions repeat earlier turns,
// so turns are de-duplicated by their prompt (time + text), keeping the copy with the most events.
function splitTurns(id, parsed) {
  const bounds = parsed.prompts.length ? parsed.prompts : [{ t: parsed.start, text: '' }];
  return bounds.map((p, i) => {
    const from = i === 0 ? Math.min(p.t, parsed.start) : p.t;
    const to = bounds[i + 1]?.t ?? Infinity;
    const events = parsed.events.filter(e => e.t >= from && e.t < to);
    const gaps = parsed.gaps.filter(g => g.t >= from && g.t < to);
    const end = Math.max(p.t, ...events.map(e => e.end), ...gaps.map(g => g.end));
    // The first turn can have calls before its first readable prompt: start there, or the time to first write is negative.
    const start = Math.min(p.t, ...events.map(e => e.t), ...gaps.map(g => g.t));
    return { id, turn: i + 1, turns: bounds.length, kind: 'turn', events, gaps, prompts: [p], start, end };
  }).filter(t => t.events.length);
}

// A Helix component's files: its folder in packages/core/src/components/ or its contract.
const COMPONENT_FILE = /(?:packages\/core\/src\/components\/([A-Z]\w+)\/|contracts\/components\/([A-Z]\w+)\.json$)/;
const componentOf = target => { const m = String(target).match(COMPONENT_FILE); return m ? (m[1] ?? m[2]) : null; };
// Created in this turn: a new file written (Write, not Edit) in its folder or its contract, or scaffolded by
// `pnpm contract X` / `pnpm helix scaffold…` / `pnpm generate:types X`.
function createdIn(turn) {
  const names = new Set();
  for (const e of turn.events) {
    if (e.kind === 'write' && /^(Write|create_file|write_file)$/.test(e.tool)) { const c = componentOf(e.target); if (c) names.add(c); }
    const m = String(e.target).match(/pnpm\s+(?:contract|generate:types)\s+([A-Z]\w+)/);
    if (m) names.add(m[1]);
  }
  return names;
}
const explainName = turn => turn.events.map(e => e.kind === 'write' && componentOf(e.target)).find(c => c && c.toLowerCase() === String(explain).toLowerCase());
const touches = (turn, name) => turn.events.some(e => e.kind === 'write' && componentOf(e.target) === name);

// Figma work for a component (the last step of a build: .ai/skills/components-to-figma.md). A turn counts when it runs
// Figma calls and either measures the component (`pnpm figma:expected <Name>`, .ai/figma-expected/<Name>.json) or
// names it in those calls' descriptions; the component named most wins (a call that inspects Toast to copy its
// conventions doesn't make Alert's Figma turn Toast's).
const KNOWN = existsSync(join(repo, 'contracts/components')) ? readdirSync(join(repo, 'contracts/components')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)) : [];
export function figmaComponent(turn) {
  // only calls that worked: a turn whose one Figma call was refused (no access yet) didn't do Figma work
  const calls = turn.events.filter(e => e.kind === 'figma' && e.ok);
  if (!calls.length) return null;
  for (const e of turn.events) {
    const m = String(e.target).match(/figma:expected\s+([A-Z]\w+)|\.ai\/figma-expected\/([A-Z]\w+)\.json/);
    if (m) return m[1] ?? m[2];
  }
  const votes = new Map();
  for (const e of calls) for (const n of KNOWN) if (new RegExp(`\\b${n}\\b`).test(e.target)) votes.set(n, (votes.get(n) ?? 0) + 1);
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

// Several components created in one turn share its clock, so each one's own time is what its files took to write:
// from the end of the call before to the end of the write, once per new file (contract, code, first story), in the whole
// session. Files sent together share that time equally. Approximate: reading and checks aren't in it.
export function ownWriting(parsed) {
  const own = new Map(); const seen = new Set();
  const { events, prompts } = parsed;
  for (let i = 0; i < events.length; i++) {
    if (events[i].kind !== 'write') continue;
    const group = [events[i]];
    while (events[i + 1]?.kind === 'write' && (events[i + 1].t < group[0].end || (group[0].msg && events[i + 1].msg === group[0].msg))) group.push(events[++i]);
    const t = group[0].t;
    let from = 0;
    for (const e of events) if (e.t < t) from = Math.max(from, Math.min(e.end, t));
    for (const p of prompts) if (p.t <= t) from = Math.max(from, p.t);
    // a write the person approved by hand ends when it was sent: the rest is their wait
    const ms = Math.min(Math.max(...group.map(e => e.asked ? e.t : e.end)) - (from || t), MAX_CALL) / group.length;
    for (const e of group) {
      const name = componentOf(e.target);
      if (!name || !/^(Write|create_file|write_file)$/.test(e.tool) || seen.has(e.target)) continue;
      seen.add(e.target);
      const o = own.get(name) ?? { ms: 0, writes: 0 };
      own.set(name, { ms: o.ms + ms, writes: o.writes + 1 });
    }
  }
  return own;
}

function componentBuilds(id, turns, own = new Map()) {
  const rows = [];
  const batched = new Set(); // created in an earlier turn together with others: its later files are already in its own time
  // With --explain <Name>, a run of turns that only edits an existing component counts too (it may have been
  // created in a session that isn't on this machine).
  const startsIn = (t, i) => {
    const names = createdIn(t);
    if (explain) { const n = explainName(t); if (n && !(i > 0 && touches(turns[i - 1], n))) names.add(n); }
    return names;
  };
  turns.forEach((t, i) => {
    const batch = explain ? [] : [...createdIn(t)].filter(n => !batched.has(n));
    for (const name of startsIn(t, i)) {
      if (batched.has(name)) continue;
      if (i > 0 && (createdIn(turns[i - 1]).has(name) || (explain && touches(turns[i - 1], name)))) continue; // already started in the previous turn
      const run = [t];
      for (let j = i + 1; j < turns.length && touches(turns[j], name); j++) run.push(turns[j]);
      rows.push({
        id, kind: 'build', name, created: createdIn(t).has(name), ...(batch.length > 1 ? { batch, own: own.get(name) } : {}), turn: run[0].turn, turnTo: run.at(-1).turn, turns: t.turns,
        events: run.flatMap(r => r.events), gaps: run.flatMap(r => r.gaps), prompts: run.flatMap(r => r.prompts),
        start: run[0].start, end: Math.max(...run.map(r => r.end)),
      });
    }
    if (batch.length > 1) for (const n of batch) batched.add(n);
  });
  // The Figma step, as its own row (phase 'figma'): consecutive turns doing Figma work for the same component. A turn
  // with no Figma call in between (a question, a status reply) doesn't end it if the next one goes on with it.
  const fig = turns.map(figmaComponent);
  for (let i = 0; i < turns.length; i++) {
    const name = fig[i];
    if (!name || (i > 0 && fig[i - 1] === name)) continue;
    const run = [turns[i]];
    let j = i + 1;
    while (j < turns.length && (fig[j] === name || (!fig[j] && fig[j + 1] === name))) run.push(turns[j++]);
    i = j - 1;
    rows.push({
      id, kind: 'build', phase: 'figma', name, created: false, turn: run[0].turn, turnTo: run.at(-1).turn, turns: turns[0].turns,
      events: run.flatMap(r => r.events), gaps: run.flatMap(r => r.gaps), prompts: run.flatMap(r => r.prompts),
      start: run[0].start, end: Math.max(...run.map(r => r.end)),
    });
  }
  return rows;
}

function collect() {
  const rows = new Map();
  for (const { dir, f } of transcriptFiles()) {
    const id = basename(f, '.jsonl');
    const parsed = parseTranscript(readFileSync(join(dir, f), 'utf8'));
    if (!parsed.events.length) continue;
    const turns = splitTurns(id, parsed).filter(t => !since || new Date(t.start).toISOString().slice(0, 10) >= since);
    const candidates = onlyComponents ? componentBuilds(id, turns, ownWriting(parsed)) : turns;
    for (const t of candidates) {
      // resumed / forked transcripts repeat earlier turns: keep the copy with the most events
      const key = `${t.name ?? ''}|${t.phase ?? ''}|${t.start}|${t.prompts[0]?.text}`;
      const prev = rows.get(key);
      if (!prev || t.events.length > prev.events.length) rows.set(key, t);
    }
    const subDir = join(dir, id, 'subagents');
    if (withSubagents && existsSync(subDir)) {
      for (const s of readdirSync(subDir).filter(s => s.endsWith('.jsonl'))) {
        const sub = parseTranscript(readFileSync(join(subDir, s), 'utf8'));
        if (!sub.events.length) continue;
        let title = basename(s, '.jsonl');
        const meta = join(subDir, s.replace('.jsonl', '.meta.json'));
        if (existsSync(meta)) { try { const m = JSON.parse(readFileSync(meta, 'utf8')); title = m.description ?? m.agentType ?? title; } catch {} }
        rows.set(`${id}/${s}`, { id: `${id}/${basename(s, '.jsonl')}`, kind: 'subagent', name: `↳ ${title}`, ...sub });
      }
    }
  }
  const out = [...rows.values()].sort((a, b) => a.start - b.start).slice(-limit);
  for (const r of out) if (!r.name) r.name = componentName(r);
  return out;
}

// Clean time (owner's rule 2026-12-15): never count a wait for the person. Cut every stretch with nothing running
// over IDLE, and the wait inside a call the person had to answer: a question counts 0, a call approved by hand counts
// only as long as that tool usually runs when nobody has to approve it (its median, else 5 s).
const IDLE = 15000;
function usualRun(row) {
  const by = new Map();
  for (const e of row.events) if (!e.asked) { const k = e.tool; if (!by.has(k)) by.set(k, []); by.get(k).push(e.end - e.t); }
  return tool => { const d = (by.get(tool) ?? []).sort((a, b) => a - b); return d.length ? d[Math.floor(d.length / 2)] : 5000; };
}
function compress(row) {
  const usual = usualRun(row);
  const span = e => !e.asked ? [e.t, e.end] : [e.t, /AskUserQuestion|ExitPlanMode/.test(e.tool) ? e.t : Math.min(e.end, e.t + usual(e.tool))];
  const pts = [...row.events.map(span), ...row.gaps.map(g => [g.t, g.end])].sort((a, b) => a[0] - b[0]);
  const cuts = [];
  let reach = row.start;
  for (const [s, e] of pts) { if (s - reach > IDLE) cuts.push([reach, s]); reach = Math.max(reach, e); }
  const x = t => { let off = 0; for (const [a, b] of cuts) { if (t >= b) off += b - a; else if (t > a) off += t - a; } return t - row.start - off; };
  return { x, cuts, total: x(reach) };
}

export function summarize(row) {
  const { x, total } = compress(row);
  // In a Figma session the first write is the first call that changes the canvas (a use_figma whose description isn't a
  // read: inspect, count, verify, screenshot…), not a file — a Figma build can write no file at all.
  const READ_ONLY = /read[- ]only|inspect|count|verify|check|list|screenshot|look/i;
  const firstWrite = row.phase === 'figma'
    ? row.events.find(e => e.kind === 'figma' && e.sub === 'fg' && !READ_ONLY.test(e.target)) ?? row.events.find(e => e.kind === 'write')
    : row.events.find(e => e.kind === 'write');
  const reads = row.events.filter(e => e.kind === 'read');
  const by = Object.fromEntries(Object.keys(READS).map(k => [k, reads.filter(e => e.sub === k).length]));
  const counts = new Map();
  for (const e of reads) if (e.sub !== 'other') counts.set(e.label, (counts.get(e.label) ?? 0) + 1);
  const unclassified = new Map();
  for (const e of reads.filter(e => e.sub === 'other')) { const k = e.tool === 'Bash' ? `Bash: ${String(e.target).split(/\s+/)[0]}` : e.tool; unclassified.set(k, (unclassified.get(k) ?? 0) + 1); }
  return {
    ttfw: firstWrite ? x(firstWrite.t) : null,
    response: total,
    readsBeforeWrite: firstWrite ? reads.filter(e => e.t < firstWrite.t).length : reads.length,
    reads: by,
    writes: row.events.filter(e => e.kind === 'write').length,
    checks: row.events.filter(e => e.kind === 'check').length,
    errors: row.events.filter(e => (e.kind === 'check' || e.kind === 'figma') && !e.ok || e.hookBlock).length,
    figma: row.events.filter(e => e.kind === 'figma').length,
    composing: row.gaps.reduce((a, g) => a + g.end - g.t, 0),
    rereads: [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5),
    unclassified: [...unclassified].sort((a, b) => b[1] - a[1]),
  };
}

// ── Render (dark, one block per session) ──────────────────────────────────────────────────────────
const mmss = ms => ms == null ? '—' : `${Math.floor(ms / 60000)}:${String(Math.floor(ms % 60000 / 1000)).padStart(2, '0')}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function marker(shape, cx, cy, color, r = 5.5) {
  const pts = (n, rot = -Math.PI / 2, rr = r) => Array.from({ length: n }, (_, i) => { const a = rot + i * 2 * Math.PI / n; return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`; }).join(' ');
  switch (shape) {
    case 'circle': return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
    case 'ring': return `<circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="none" stroke="${color}" stroke-width="1.6"/>`;
    case 'dot': return `<circle cx="${cx}" cy="${cy}" r="2.6" fill="${color}"/>`;
    case 'square': return `<rect x="${cx - r + 0.5}" y="${cy - r + 0.5}" width="${2 * r - 1}" height="${2 * r - 1}" fill="${color}"/>`;
    case 'diamond': return `<polygon points="${pts(4, -Math.PI / 2, r + 0.5)}" fill="${color}"/>`;
    case 'triangle': return `<polygon points="${pts(3, -Math.PI / 2, r + 1)}" fill="${color}"/>`;
    case 'hexagon': return `<polygon points="${pts(6, 0)}" fill="${color}"/>`;
    case 'star': {
      const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * 0.45 : r + 1; return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`; }).join(' ');
      return `<polygon points="${p}" fill="${color}"/>`;
    }
  }
  return '';
}

// Everything the browser needs to draw a row, in agent-time ms — drawn client-side so the zoom works.
function layout(rows) {
  return rows.map(r => {
    const { x, cuts, total } = compress(r);
    const s = summarize(r);
    const firstWrite = r.events.find(e => e.kind === 'write');
    const written = new Set(); const nums = {};
    const events = r.events.map(e => {
      const o = { x: x(e.t), kind: e.kind, sub: e.sub, label: e.label, ok: e.ok, hook: !!e.hookBlock };
      if (e.kind === 'read') o.lane = firstWrite && e.t >= firstWrite.t ? 'review' : 'priming';
      if (e.kind === 'write') {
        const key = String(e.target); const fix = written.has(key); written.add(key);
        const k = e.sub + (fix ? 'F' : 'W'); nums[k] = (nums[k] ?? 0) + 1;
        o.tag = `${k}${nums[k]}`; o.fix = fix;
      }
      return o;
    });
    const day = new Date(r.start).toISOString().slice(0, 10), clock = new Date(r.start).toTimeString().slice(0, 5);
    return {
      name: r.name, when: `${day} ${clock}`, session: String(r.id).split('/').pop().slice(0, 8),
      turn: r.kind === 'build' ? (r.turnTo > r.turn ? `turns ${r.turn}-${r.turnTo} of ${r.turns}` : `turn ${r.turn} of ${r.turns}`) : r.turn ? `turn ${r.turn}/${r.turns}` : 'subagent',
      prompts: r.prompts.slice(1).map(p => ({ x: x(p.t), text: p.text.replace(/\s+/g, ' ').slice(0, 200) })), note: (r.prompts[0]?.text ?? '').replace(/\s+/g, ' ').slice(0, 90),
      ttfw: s.ttfw, total, errors: s.errors, reads: s.readsBeforeWrite,
      events, gaps: r.gaps.map(g => [x(g.t), x(g.end), g.draft ? 1 : 0]).filter(([a, b]) => b - a > 0), cuts: cuts.map(([c]) => x(c)),
    };
  });
}

// Pure: runs in the browser (serialized into the page). px = pixels per minute, maxMin = longest row shown.
function drawChart(data, px, maxMin) {
  const L = 150, R = 30, HEAD = 34, AX = 26;
  const LANES = [
    { key: 'priming', label: 'Priming', h: 30 },
    { key: 'writes', label: 'Writes', sub: 'contract · types · code · css', h: 40 },
    { key: 'checks', label: 'Checks · Figma', sub: 'verify · lint · a11y · tests', h: 34 },
    { key: 'review', label: 'Output review', h: 28 },
  ];
  const GAP = 40; // between components: room, and a line in the middle (owner 2026-12-16)
  const blockH = HEAD + LANES.reduce((a, l) => a + l.h, 0) + GAP;
  const maxT = Math.min(maxMin * 60000, Math.max(60000, ...data.map(d => d.total))) + 15000;
  const W = Math.max(900, L + R + maxT / 60000 * px);
  const sx = t => L + Math.min(t, maxT) / 60000 * px;
  const step = [15000, 30000, 60000, 120000, 300000, 600000, 900000, 1800000, 3600000].find(st => st / 60000 * px >= 90) ?? 7200000;
  const ticks = []; for (let t = 0; t <= maxT; t += step) ticks.push(t);
  const axis = y => `<text x="10" y="${y + 16}" class="ax">elapsed</text>` + ticks.map(t => `<text x="${sx(t)}" y="${y + 16}" class="ax" text-anchor="middle">${mmss(t)}</text>`).join('');
  let svg = axis(0);
  data.forEach((d, i) => {
    const y0 = AX + i * blockH;
    if (i) svg += `<line x1="0" x2="${W}" y1="${y0 - GAP / 2}" y2="${y0 - GAP / 2}" class="sep"/>`;
    svg += `<rect x="0" y="${y0}" width="${W}" height="${blockH - GAP}" class="block"/>`;
    const nm = d.name.length > 22 ? d.name.slice(0, 21) + '…' : d.name;
    svg += `<text x="12" y="${y0 + 22}" class="name">${esc(nm)}<title>${esc(d.name)}</title></text>`;
    svg += `<text x="${12 + nm.length * 9.6 + 16}" y="${y0 + 22}" class="meta"><tspan class="dim">${d.when} · ${d.turn} · session ${esc(d.session)}</tspan>   AI Speed <tspan class="b">${mmss(d.ttfw)}</tspan> · response <tspan class="b">${mmss(d.total)}</tspan> · ${d.errors} error${d.errors === 1 ? '' : 's'} · ${d.reads} reads before first write · <tspan class="dim">${esc(d.note)}</tspan></text>`;
    let ly = y0 + HEAD; const laneY = {};
    for (const lane of LANES) {
      laneY[lane.key] = ly + lane.h / 2;
      svg += `<line x1="0" x2="${W}" y1="${ly}" y2="${ly}" class="lane"/><text x="12" y="${ly + lane.h / 2 + (lane.sub ? -2 : 4)}" class="ll">${lane.label}</text>`;
      if (lane.sub) svg += `<text x="12" y="${ly + lane.h / 2 + 10}" class="ls">${lane.sub}</text>`;
      ly += lane.h;
    }
    svg += ticks.map(t => `<line x1="${sx(t)}" x2="${sx(t)}" y1="${y0 + HEAD}" y2="${ly}" class="grid"/>`).join('');
    for (const p of d.prompts || []) if (p.x < maxT) svg += `<g class="hit" data-tip="${esc(mmss(p.x) + ' · your next prompt\n' + p.text)}"><line x1="${sx(p.x)}" x2="${sx(p.x)}" y1="${y0 + HEAD}" y2="${ly}" class="turn"/><rect x="${sx(p.x) - 4}" y="${y0 + HEAD}" width="8" height="${ly - y0 - HEAD}" fill="transparent"/></g>`;
    for (const c of d.cuts) if (c < maxT) svg += `<text x="${sx(c)}" y="${y0 + HEAD + 9}" class="cut" text-anchor="middle">≈</text>`;
    for (const [a, b, dr] of d.gaps) { if (a >= maxT) continue; const xa = sx(a), xb = sx(b); if (xb - xa >= 2) svg += `<g class="hit" data-tip="${esc(mmss(a) + ' · ' + (dr ? 'Drafting the next file (the model writes its content before saving it)' : 'Thinking (no tool running)') + ' · ' + mmss(b - a))}"><rect x="${xa}" y="${laneY.writes - 4}" width="${xb - xa}" height="8" fill="url(#${dr ? 'draft' : 'hatch'})"/></g>`; }
    // Tags and pills: full label when there's room, otherwise a compact mark (hover still shows it).
    let tagEnd = [-1, -1], pillEnd = [-1, -1];
    for (const e of d.events) {
      if (e.x >= maxT) continue;
      const cx = sx(e.x);
      const what = e.kind === 'read' ? READS[e.sub].label + (e.lane === 'review' ? ' (re-read after writing)' : '') : e.kind === 'write' ? (e.fix ? 'Correction of a file already written' : 'New file written') : e.kind === 'figma' ? 'Figma call' : (e.ok ? 'Check passed' : 'Check failed') + (e.hook ? ' (blocked by a hook)' : '');
      const tip = ` data-tip="${esc(`${mmss(e.x)} · ${what}\n${e.label}`)}"`;
      if (e.kind === 'read') {
        const k = READS[e.sub];
        svg += `<g class="hit"${tip}><circle cx="${cx}" cy="${laneY[e.lane]}" r="8" fill="transparent"/>${marker(k.shape, cx, laneY[e.lane], k.color)}</g>`;
      } else if (e.kind === 'write') {
        const w = e.tag.length * 6.6 + 8;
        const row = tagEnd[0] <= cx ? 0 : tagEnd[1] <= cx ? 1 : -1;
        if (row >= 0) {
          const ty = laneY.writes - 13 + row * 15;
          svg += `<g class="hit"${tip}><rect x="${cx}" y="${ty - 3}" width="${w}" height="14" rx="2" class="${e.fix ? 'tagF' : 'tagW'}"/><text x="${cx + 4}" y="${ty + 7.5}" class="tagt${e.fix ? 'F' : ''}">${e.tag}</text></g>`;
          tagEnd[row] = cx + w + 2;
        } else svg += `<g class="hit"${tip}><rect x="${cx - 1}" y="${laneY.writes - 9}" width="3" height="18" class="${e.fix ? 'tickF' : 'tickW'}"/></g>`;
      } else {
        const t = e.kind === 'figma' ? '◇' + e.sub : e.sub;
        const w = (t.length + 2) * 6.4 + 4, cls = e.ok ? 'pass' : 'fail';
        const row = pillEnd[0] <= cx ? 0 : pillEnd[1] <= cx ? 1 : -1;
        if (row >= 0) {
          const py = laneY.checks - 15 + row * 15;
          svg += `<g class="hit"${tip}><rect x="${cx}" y="${py}" width="${w}" height="13" rx="2" class="${cls}"/><text x="${cx + 3}" y="${py + 10}" class="${cls}t">${e.ok ? '✓' : '✗'} ${esc(t)}</text></g>`;
          pillEnd[row] = cx + w + 2;
        } else svg += `<g class="hit"${tip}><rect x="${cx - 1}" y="${laneY.checks - 8}" width="3" height="16" class="${cls}"/></g>`;
      }
    }
    const end = sx(d.total);
    if (d.total > maxT) svg += `<text x="${W - R - 4}" y="${y0 + HEAD + 14}" class="cut" text-anchor="end">continues → ${mmss(d.total)}</text>`;
    else {
      svg += `<rect x="${end}" y="${y0 + HEAD}" width="${Math.max(0, W - R - end)}" height="${ly - y0 - HEAD}" fill="url(#hatch2)"/><line x1="${end}" x2="${end}" y1="${y0 + HEAD}" y2="${ly}" class="resp"/>`;
      svg += `<rect x="${end - 92}" y="${ly - 17}" width="90" height="14" class="respbg"/><text x="${end - 47}" y="${ly - 7}" class="respt" text-anchor="middle">RESPONSE ${mmss(d.total)}</text>`;
    }
  });
  const H = AX + data.length * blockH + AX;
  svg += `<g transform="translate(0 ${H - AX})">${axis(0)}</g>`;
  return `<svg width="${W}" height="${H}"><defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#2a2a2a"/><line x1="0" y1="0" x2="0" y2="5" stroke="#555" stroke-width="2"/></pattern><pattern id="hatch2" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#2a2a2a" stroke-width="2"/></pattern></defs>${svg}</svg>`;
}

function render(rows) {
  const lay = rows.map(r => ({ r, s: summarize(r) }));
  const data = layout(rows);
  const legend = Object.values(READS).map(k => `<span class="key"><svg width="14" height="14">${marker(k.shape, 7, 7, k.color, 5)}</svg>${esc(k.label)}</span>`).join('')
    + `<span class="key"><b class="tW">xW1</b>Write</span><span class="key"><b class="tF">xF1</b>Correction</span><span class="key"><b class="pF">✗</b>Failure</span><span class="key"><b class="pP">✓</b>Pass</span><span class="key"><svg width="22" height="10"><rect width="22" height="10" fill="url(#hatch)"/></svg>Thinking (no tool)</span><span class="key"><svg width="22" height="10"><rect width="22" height="10" fill="url(#draft)"/></svg>Drafting a file (before it is saved)</span>`;

  const files = 'c contract · t types · x component · s css · y stories · d doc · e test · k tokens · m markdown · o other';
  const table = lay.map(({ r, s }) => `<tr><td>${esc(r.name)}</td><td>${new Date(r.start).toISOString().slice(0, 16).replace('T', ' ')}</td><td>${mmss(s.ttfw)}</td><td>${mmss(s.response)}</td><td>${s.readsBeforeWrite}</td>${Object.keys(READS).map(k => `<td>${s.reads[k] || ''}</td>`).join('')}<td>${s.writes}</td><td>${s.checks}</td><td>${s.errors || ''}</td><td class="rr">${s.rereads.map(([l, n]) => `${esc(l)} ×${n}`).join('<br>')}</td></tr>`).join('');
  const unc = new Map();
  for (const { s } of lay) for (const [k, n] of s.unclassified) unc.set(k, (unc.get(k) ?? 0) + n);
  const uncList = [...unc].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => `${esc(k)} ×${n}`).join(' · ');

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Helix · agent session timeline</title>
<style>
body{margin:0;padding:24px;background:#151515;color:#d4d4d4;font:13px/1.4 var(--timeline-font, system-ui, sans-serif)}
h1{font:600 18px var(--timeline-font, system-ui, sans-serif);color:#f5f5f5;margin:0 0 4px}.sub{color:#8a8a8a;margin:0 0 16px;font-family:var(--timeline-font, system-ui, sans-serif)}
.wrap{background:#1c1c1c;border:1px solid #2c2c2c;border-radius:8px;overflow-x:auto}
svg text{font-family:var(--timeline-font, system-ui, sans-serif)}.sep{stroke:#2c2c2c;stroke-width:1}
.ax{fill:#7a7a7a;font-size:11px}.block{fill:#1c1c1c}.name{fill:#fff;font-size:15px;font-weight:700}.meta{fill:#d4d4d4;font-size:11.5px}.dim{fill:#8a8a8a}.b{font-weight:700;fill:#fff}
.lane{stroke:#2e2e2e}.grid{stroke:#262626}.ll{fill:#d4d4d4;font-size:11px}.ls{fill:#7a7a7a;font-size:9.5px}
.turn{stroke:#5b5b5b;stroke-dasharray:2 3}.cut{fill:#6b7280;font-size:11px}
.tagW{fill:#fff}.tagF{fill:#151515;stroke:#fff;stroke-width:1.2}.tagt{fill:#111;font-size:10.5px;font-weight:700}.tagtF{fill:#fff;font-size:10.5px;font-weight:700}
.pass{fill:#132a17;stroke:#3fb950}.passt{fill:#5fd16f;font-size:10px}.fail{fill:#2d1414;stroke:#f85149}.failt{fill:#ff7b72;font-size:10px}
.resp{stroke:#fff;stroke-width:2}.respbg{fill:#fff}.respt{fill:#111;font-size:9.5px;font-weight:700}
.legend{display:flex;flex-wrap:wrap;gap:8px 18px;margin:14px 2px;font:12px var(--timeline-font, system-ui, sans-serif);color:#d4d4d4}.key{display:inline-flex;align-items:center;gap:6px}
.key b{font:700 10px var(--timeline-font, system-ui, sans-serif);padding:1px 4px;border-radius:2px}.tW{background:#fff;color:#111}.tF{border:1px solid #fff;color:#fff}.pF{border:1px solid #f85149;color:#ff7b72;background:#2d1414}.pP{border:1px solid #3fb950;color:#5fd16f;background:#132a17}
table{border-collapse:collapse;margin-top:18px;font-size:11.5px}th,td{border-bottom:1px solid #2c2c2c;padding:5px 8px;text-align:left;vertical-align:top}th{color:#8a8a8a;font-weight:500}td.rr{color:#9a9a9a;font-size:10.5px}
.controls{display:flex;gap:24px;align-items:center;margin:0 0 12px;font:13px var(--timeline-font, system-ui, sans-serif);color:#d4d4d4}.controls input[type=range]{width:260px;vertical-align:middle}.controls input[type=number],.controls input[type=search]{background:#222;color:#eee;border:1px solid #444;border-radius:4px;padding:3px 6px;width:70px}.controls input[type=search]{width:160px}
.hit{cursor:help}#info{position:fixed;display:none;max-width:440px;background:#fff;color:#111;font:12px/1.45 var(--timeline-font, system-ui, sans-serif);padding:8px 10px;border-radius:6px;white-space:pre-wrap;pointer-events:none;box-shadow:0 4px 16px #0008;z-index:9}
.tickW{fill:#fff}.tickF{fill:none;stroke:#fff}
.note{color:#8a8a8a;font:12px var(--timeline-font, system-ui, sans-serif);margin-top:10px}
</style></head><body>
<h1>Where agent sessions spend their time</h1>
<p class="sub">${rows.length} ${onlyComponents ? 'component build(s)' : 'turn(s)'} ${match ? `mentioning “${esc(match)}”` : `from ${esc(dir.replace(homedir(), '~'))}`} · clean agent time: every wait for you is cut (≈): between prompts, permission prompts, questions · dashed line = a new prompt from you · hover any marker for the file or command</p>
<div class="controls">
  <label>Zoom <input id="px" type="range" min="10" max="400" value="${PX_PER_MIN}"> <span id="pxv"></span></label>
  <label>Show up to <input id="mx" type="number" min="1" max="600" value="${maxMinutes}"> min per row</label>
  <label>Filter <input id="q" type="search" placeholder="Button, Modal…"></label>
</div>
<div class="wrap" id="chart"></div>
<div id="info"></div>
<svg width="0" height="0" style="position:absolute"><defs><pattern id="draft" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#3a3a3a"/><line x1="0" y1="0" x2="0" y2="5" stroke="#bbb" stroke-width="2"/></pattern><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#2a2a2a"/><line x1="0" y1="0" x2="0" y2="5" stroke="#555" stroke-width="2"/></pattern></defs></svg>
<script>
const DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};
const READS = ${JSON.stringify(READS)};
const mmss = ${mmss.toString()};
const esc = ${esc.toString()};
${marker.toString()}
${drawChart.toString()}
const $ = id => document.getElementById(id);
function draw() {
  const q = $('q').value.trim().toLowerCase();
  const rows = q ? DATA.filter(d => (d.name + ' ' + d.note).toLowerCase().includes(q)) : DATA;
  $('pxv').textContent = $('px').value + ' px/min';
  $('chart').innerHTML = drawChart(rows, +$('px').value, +$('mx').value || 45);
}
const info = $('info');
document.addEventListener('mousemove', ev => {
  const g = ev.target.closest && ev.target.closest('[data-tip]');
  if (!g) { info.style.display = 'none'; return; }
  info.textContent = g.getAttribute('data-tip');
  info.style.display = 'block';
  info.style.left = Math.min(ev.clientX + 14, innerWidth - 460) + 'px';
  info.style.top = (ev.clientY + 14) + 'px';
});
for (const id of ['px', 'mx', 'q']) $(id).addEventListener('input', draw);
draw();
</script>
<div class="legend">${legend}</div>
<p class="note">Write tags: ${files}. W = first write of a file, F = a later edit to the same file (a correction).</p>
<table><thead><tr><th>${onlyComponents ? "Component" : "Turn"}</th><th>Started</th><th>AI Speed</th><th>Response</th><th>Reads before 1st write</th>${['Skills & rules', 'Refs & guides', 'Schema types', 'Tokens', 'Specs', 'Conventions', 'Code', 'Other'].map(h => `<th>${h}</th>`).join('')}<th>Writes</th><th>Checks</th><th>Errors</th><th>Re-read most</th></tr></thead><tbody>${table}</tbody></table>
${uncList ? `<p class="note">Not classified (grey dots): ${uncList}</p>` : ''}
</body></html>`;
}

// On white, in color — Storybook's Metrics/AI/Speed › Timeline (owner 2026-12-16; it was black and white before). Grays
// are inverted (dark page → white); each kind of read keeps its own color and shape, in a tone that reads on white; a
// passed check is a green pill and a failed one a red pill.
const ON_WHITE = { '#151515': '#ffffff', '#1c1c1c': '#ffffff',
  '#132a17': '#e6f4ea', '#3fb950': '#1a7f37', '#5fd16f': '#1a7f37', '#2d1414': '#fdecea', '#f85149': '#cf222e', '#ff7b72': '#cf222e',
  '#3b82f6': '#2563eb', '#22a06b': '#15803d', '#a855f7': '#9333ea', '#ec4899': '#db2777', '#f04b23': '#e0431a', '#e8891c': '#d97706',
  '#cbd5e1': '#64748b', '#6b7280': '#8a8a8a' };
export function onWhite(html) {
  return html.replace(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, hex => {
    const h = hex.toLowerCase(); if (ON_WHITE[h]) return ON_WHITE[h];
    const full = h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16));
    if (r !== g || g !== b) return hex; // not a gray
    return '#' + (255 - r).toString(16).padStart(2, '0').repeat(3);
  });
}

// A label for the public page: a path inside a Helix clone becomes relative to it, any other path on the person's computer
// keeps only its last part, and a Figma upload or asset link (they work without signing in) keeps only its host.
export function publicLabel(label) {
  return label
    .replace(/https:\/\/(?:mcp\.figma\.com|www\.figma\.com\/ap)[^\s"')]*/g, 'figma.com/…')
    .replace(/(?:~|\/Users\/[^\/\s]+|\/private\/tmp|\/tmp|\/var\/folders)\/(?:Application Support|\\ |[^\s"'`;|&)])*/g, path => {
      const inClone = path.match(/\/(?:helixds|helix-ds|Design-system-ai-ready)(?:\/\.claude\/worktrees\/[^/]+)?(?:\/(.*))?$/);
      if (inClone) return inClone[1] || '.';
      const last = path.split('/').filter(Boolean).at(-1);
      return /\.\w{1,5}$/.test(last) ? `…/${last}` : '…';
    })
    .replace(/-Users-[\w-]+/g, '…')
    .replace(DASHES, '-');
}
// Storybook shows no em or en dash (owner 2026-12-16, pnpm verify:no-dashes); a lone one is an empty cell and stays.
const DASHES = /(?<![>'])[—–]|[—–](?![<'])/g;

// The blocks of builds recorded on another machine (the cloud) stay in the timeline: their transcripts aren't here to
// redraw them. A block drawn again replaces its earlier copy.
export function keepBlocks(before, after) {
  const read = html => {
    const data = html.match(/^const DATA = (.*);$/m); const body = html.match(/<tbody>([\s\S]*?)<\/tbody>/);
    if (!data || !body) return [];
    const trs = body[1].match(/<tr>[\s\S]*?<\/tr>/g) ?? [];
    return JSON.parse(data[1].replace(DASHES, '-')).map((d, i) => ({ d, tr: (trs[i] ?? '').replace(DASHES, '-') }));
  };
  const id = b => `${b.d.session}|${b.d.name}|${b.d.turn.split(' of ')[0]}`;
  const now = read(after); const drawn = new Set(now.map(id));
  const all = [...read(before).filter(b => !drawn.has(id(b))), ...now].sort((a, b) => a.d.when.localeCompare(b.d.when));
  return after
    .replace(/^const DATA = .*;$/m, () => `const DATA = ${JSON.stringify(all.map(b => b.d)).replace(/</g, '\\u003c')};`)
    .replace(/<tbody>[\s\S]*?<\/tbody>/, () => `<tbody>${all.map(b => b.tr).join('')}</tbody>`)
    .replace(/(<p class="sub">)\d+/, (_, p) => p + all.length);
}

// ── Where the time after the first write went (owner 2026-12-17: one time per process, to see what to improve) ─────
// Works on a timeline block (layout), so a build recorded on another machine, whose transcript isn't here, gets its
// steps too. Every moment after the first write belongs to exactly one step, so the steps add up to the writing time:
//   · a write, with the reads and the drafting that led to it, goes to the step of the file it wrote
//   · a check goes to `checks`, and so does correcting a file once a check has run, a throwaway script and what's left
//     after the last write or check (commit, status)
//   · in a code build, Figma calls and edits to another component's files go to `other`: work of the same session that
//     isn't this component's
//   · in Figma: documentation = the doc card and the Propstar table, review = the audit, every read-only look at the
//     canvas and the checks, design = everything else
export const CODE_STEPS = ['contract', 'component', 'stories', 'docs', 'checks', 'other'];
export const FIGMA_STEPS = ['design', 'docs', 'review'];
const FIGMA_DOCS = /doc[- ]?cards?\b|propstar|documentation/i;
const FIGMA_LOOK = /read[- ]only|\b(audit|inspect|count|verify|check|list|screenshot|look|read|compare|measure|find|get)\b/i;
function fileStep(path) {
  if (/\.doc\.ts\b|\.mdx\b/.test(path)) return 'docs';
  if (/\.stories\.tsx\b/.test(path)) return 'stories';
  if (/contracts\/|\.types\.ts\b|tokens[\w.]*\.json|packages\/tokens\/|evals\/prompts\/|\.ai\/maps\//.test(path)) return 'contract';
  if (/packages\/|apps\/|\.tsx\b|\.css\b/.test(path)) return 'component';
  return 'checks';
}
export function buildSteps(block, phase) {
  if (block.ttfw === null || block.ttfw === undefined) return null;
  const figma = phase === 'figma';
  const ms = Object.fromEntries((figma ? FIGMA_STEPS : CODE_STEPS).map(k => [k, 0]));
  const events = block.events.filter(e => e.x >= block.ttfw);
  let checked = false;
  // The step of an event: [while it's being prepared, while it runs], or null for a read (it belongs to what comes next).
  const stepOf = e => {
    if (figma) {
      if (e.kind === 'check') return ['review', 'review'];
      if (e.kind === 'write') return ['design', 'design'];
      if (e.kind !== 'figma') return null;
      const said = e.label.replace(/\bmcp__\S+/g, '');
      const step = FIGMA_DOCS.test(said) ? 'docs' : e.sub !== 'fg' || FIGMA_LOOK.test(said) ? 'review' : 'design';
      return [step, step];
    }
    if (e.kind === 'figma') return ['other', 'other'];
    if (e.kind === 'check') {
      // a script that edits a file and then checks it, in one command: writing it is that file's time
      const edits = e.label.match(/python3 - <<[\s\S]*?\bp\s*=\s*['"]([^'"]+)['"]/);
      const step = edits && !checked ? fileStep(edits[1]) : 'checks';
      checked = true;
      return [step, 'checks'];
    }
    if (e.kind !== 'write') return null;
    const owner = e.label.match(/(?:components|Components)\/([A-Z]\w+)|\/([A-Z]\w+)\.(?:tsx|doc\.ts|types\.ts)\b/);
    const file = owner && (owner[1] ?? owner[2]);
    // another component's file: a shell command that only names it was reading it as an example
    if (file && file !== block.name) return /^Bash/.test(e.label) ? null : ['other', 'other'];
    const step = e.fix && checked ? 'checks' : fileStep(e.label);
    return [step, step];
  };
  let from = block.ttfw; // start of the stretch no step owns yet
  events.forEach((e, i) => {
    const step = stepOf(e);
    if (!step) return;
    const next = events[i + 1]?.x ?? block.total;
    // It runs until the model starts composing the next call (a gap), else until that call starts.
    const gap = block.gaps.find(([a, b]) => a >= e.x && b <= next + 1);
    const end = Math.max(e.x, Math.min(next, gap ? gap[0] : next));
    ms[step[0]] += Math.max(0, e.x - from);
    ms[step[1]] += end - Math.max(from, e.x);
    from = Math.max(from, end);
  });
  ms[figma ? 'review' : 'checks'] += Math.max(0, block.total - from);
  return Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, Math.round(v / 1000)]));
}
/** Each recorded build with its steps, read from the timeline page's blocks (same component, day and times). */
export function withSteps(builds, html) {
  const data = html.match(/^const DATA = (.*);$/m);
  const blocks = data ? JSON.parse(data[1]) : [];
  return builds.map(b => {
    const block = b.ttfwSec === null ? null : blocks.find(d => d.name === b.name && Math.round(d.total / 1000) === b.activeSec && Math.round(d.ttfw / 1000) === b.ttfwSec);
    const steps = block ? buildSteps(block, b.phase) : b.steps;
    return steps ? { ...b, steps } : b;
  });
}

// ── Main ──────────────────────────────────────────────────────────────────────────────────────────
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const rows = collect();
  if (!rows.length) { console.error('No sessions found.'); process.exit(1); }
  if (explain) {
    const builds = rows.filter(r => r.name.toLowerCase() === explain.toLowerCase());
    if (!builds.length) { console.error(`No build of ${explain} found. Builds: ${[...new Set(rows.map(r => r.name))].join(', ')}`); process.exit(1); }
    for (const r of builds) {
      const { x, total } = compress(r);
      const s = summarize(r);
      const dur = e => Math.max(0, x(e.end) - x(e.t));
      const bucket = e => e.kind === 'read' ? (e.sub === 'other' ? 'Shell & search' : 'Reading ' + READS[e.sub].label.toLowerCase()) : e.kind === 'write' ? 'Writing files' : e.kind === 'figma' ? 'Figma' : 'Running checks';
      const by = new Map();
      for (const e of r.events) by.set(bucket(e), (by.get(bucket(e)) ?? 0) + dur(e));
      by.set('Drafting file content (before each write)', r.gaps.filter(g => g.draft).reduce((a, g) => a + x(g.end) - x(g.t), 0));
      by.set('Thinking (no tool running)', r.gaps.filter(g => !g.draft).reduce((a, g) => a + x(g.end) - x(g.t), 0));
      const bar = ms => '█'.repeat(Math.round(ms / total * 40));
      console.log(`\n${r.name} ${r.phase === 'figma' ? '(in Figma)' : r.created ? '(created)' : '(edited — created elsewhere)'} — ${new Date(r.start).toISOString().slice(0, 16).replace('T', ' ')} · ${r.prompts.length} prompt(s) from you`);
      console.log(`  Agent time ${mmss(total)} · first write at ${mmss(s.ttfw)} · ${s.readsBeforeWrite} reads before it · ${s.writes} writes · ${s.checks} checks, ${s.errors} failed\n`);
      console.log('  Where the time went  (calls that run in parallel overlap, so it can add up to more than 100%)');
      for (const [k, v] of [...by].sort((a, b) => b[1] - a[1])) if (v > 1000) console.log(`   ${mmss(v).padStart(6)}  ${String(Math.round(v / total * 100)).padStart(3)}%  ${bar(v).padEnd(40)} ${k}`);
      console.log('\n  Longest single calls');
      for (const e of [...r.events].sort((a, b) => dur(b) - dur(a)).slice(0, 8)) console.log(`   ${mmss(dur(e)).padStart(6)}  ${e.label.slice(0, 110)}${e.kind === 'check' || e.kind === 'figma' ? (e.ok ? '  ✓' : '  ✗') : ''}`);
      const longGaps = [...r.gaps].map(g => x(g.end) - x(g.t)).sort((a, b) => b - a).slice(0, 3);
      if (longGaps.length) console.log(`\n  Longest thinking pauses: ${longGaps.map(mmss).join(', ')}`);
      const failed = r.events.filter(e => (e.kind === 'check' || e.kind === 'figma') && !e.ok || e.hookBlock);
      if (failed.length) { console.log('\n  Failed checks / blocked calls'); for (const e of failed) console.log(`   ${mmss(x(e.t)).padStart(6)}  ${e.label.slice(0, 110)}`); }
      const fixes = new Map(); const seen = new Set();
      for (const e of r.events.filter(e => e.kind === 'write')) { const k = shortPath(e.target); if (seen.has(k)) fixes.set(k, (fixes.get(k) ?? 1) + 1); seen.add(k); }
      if (fixes.size) { console.log('\n  Files edited again and again'); for (const [k, n] of [...fixes].sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log(`   ×${n}  ${k}`); }
      if (s.rereads.length) { console.log('\n  Read more than once'); for (const [l, n] of s.rereads) console.log(`   ×${n}  ${l.slice(0, 110)}`); }
      if (r.prompts.length > 1) { console.log('\n  Your prompts during the build'); for (const p of r.prompts) console.log(`   ${mmss(x(p.t)).padStart(6)}  ${p.text.replace(/\s+/g, ' ').slice(0, 110)}`); }
    }
  } else if (recording) {
    // Storybook's Metrics/AI/Speed page reads quality/agent-speed.json. Builds from earlier runs are kept (transcripts
    // live on one machine and get cleaned up); a build seen again is updated in place. Numbers only — no paths,
    // commands or prompt text leave the transcript.
    const file = join(repo, 'quality', 'agent-speed.json');
    const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { builds: [] };
    const byKey = new Map(prev.builds.map(b => [b.key, b]));
    let added = 0;
    for (const r of rows.filter(r => r.kind === 'build')) {
      const s = summarize(r); const phase = r.phase ?? 'code';
      const started = new Date(r.start).toISOString();
      const key = `${r.name}|${phase}|${started.slice(0, 16)}`;
      if (!byKey.has(key)) added++;
      if (r.batch) {
        // One of several components created in the same turn: only its own writing time is its own.
        byKey.set(key, { key, name: r.name, phase, created: !!r.created, started, batch: r.batch.length,
          ttfwSec: null, activeSec: Math.round((r.own?.ms ?? 0) / 1000), readsBeforeWrite: null, writes: r.own?.writes ?? 0, checks: null, errors: null, figmaCalls: 0 });
        continue;
      }
      byKey.set(key, { ...byKey.get(key), key, name: r.name, phase, created: !!r.created, started,
        ttfwSec: s.ttfw === null ? null : Math.round(s.ttfw / 1000), activeSec: Math.round(s.response / 1000), readsBeforeWrite: s.readsBeforeWrite,
        writes: s.writes, checks: s.checks, errors: s.errors, figmaCalls: s.figma });
    }
    const builds = [...byKey.values()].sort((a, b) => a.started.localeCompare(b.started));
    mkdirSync(dirname(file), { recursive: true });
    // The same timeline as the HTML report, on white and in color, for Storybook's Metrics/AI/Speed › Timeline story. Storybook is public, so
    // the person's prompts keep their dashed line but lose their text, and labels lose the folders of their computer.
    const quiet = rows.filter(r => r.kind === 'build').map(r => ({ ...r, prompts: r.prompts.map(p => ({ ...p, text: '' })), events: r.events.map(e => ({ ...e, label: publicLabel(e.label) })) }));
    const page = join(repo, 'quality', 'agent-timeline.html');
    // components created in the same turn are one block, not the same block once each
    const blocks = quiet.filter((r, i) => !r.batch || quiet.findIndex(q => q.batch && q.id === r.id && q.start === r.start) === i)
      .map(r => r.batch ? { ...r, name: r.batch.join(' + ') } : r);
    const html = keepBlocks(existsSync(page) ? readFileSync(page, 'utf8') : '', onWhite(render(blocks)));
    writeFileSync(page, html);
    writeFileSync(file, JSON.stringify({ $comment: 'Generated by `pnpm eval:timeline --match helix --record`: clean agent time per component build, waits for the person cut (ADR-020). TTFW = active time to first write.', updated: new Date().toISOString(), builds: withSteps(builds, html) }, null, 2) + '\n');
    console.log(`✅ quality/agent-speed.json — ${builds.length} builds (${added} new) · quality/agent-timeline.html`);
  } else if (args.includes('--json')) {
    console.log(JSON.stringify(rows.map(r => ({ id: r.id, kind: r.kind, name: r.name, ...(r.phase ? { phase: r.phase } : {}), started: new Date(r.start).toISOString(), ...summarize(r) })), null, 2));
  } else {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, render(rows));
    for (const r of rows) {
      const s = summarize(r);
      console.log(`${r.kind === 'subagent' ? '  ' : ''}${r.name}${r.phase === 'figma' ? ' (Figma)' : ''} — TTFW ${mmss(s.ttfw)} · response ${mmss(s.response)} · ${s.readsBeforeWrite} reads before first write · ${s.writes} writes · ${s.errors} errors`);
      if (debug && s.unclassified.length) console.log(`   not classified: ${s.unclassified.map(([k, n]) => `${k} ×${n}`).join(' · ')}`);
    }
    console.log(`\n→ ${out}`);
  }
}
