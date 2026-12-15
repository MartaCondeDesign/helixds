#!/usr/bin/env node
/**
 * Minimal static file server for a built Storybook — no dependencies.
 * verify:stable runs the test-runner against it instead of the dev server: a dev server reloads the page
 * whenever Vite re-optimizes a dependency or a file changes mid-run, which killed play tests at random
 * ("Execution context was destroyed", then 15 s timeouts). A static build never reloads.
 *
 * Usage: node scripts/serve-static.mjs <dir> <port>
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [dir, portArg] = process.argv.slice(2);
if (!dir || !portArg) {
  console.error('Usage: node scripts/serve-static.mjs <dir> <port>');
  process.exit(1);
}
const root = path.resolve(dir);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
};

http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(root, rel);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
    res.end(data);
  });
}).listen(Number(portArg), '127.0.0.1', () => console.log(`Serving ${root} on http://127.0.0.1:${portArg}`));
