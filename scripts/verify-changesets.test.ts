import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readChangesets, removedProps } from './verify-changesets';

const diffOf = (file: string, lines: string[]) =>
  `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n${lines.join('\n')}\n`;

test('a renamed prop is caught (FAB actions → options, #96)', () => {
  const diff = diffOf('packages/core/src/components/FAB/FAB.types.ts', [
    '-  /** Speed-dial actions revealed when expanded. */',
    '-  actions?: FABAction[];',
    '+  /** Speed-dial actions revealed when expanded, one entry per action. */',
    '+  options?: FABAction[];',
  ]);
  assert.deepEqual(removedProps(diff), [{ file: 'packages/core/src/components/FAB/FAB.types.ts', prop: 'actions' }]);
});

test('a prop that only moves or changes its type is not a removal', () => {
  const diff = diffOf('packages/core/src/components/Avatar/Avatar.types.ts', [
    '-  size?: AvatarSize;',
    '+  size?: AvatarSize | number;',
    '-  readonly label: string;',
    '+  readonly label: string;',
  ]);
  assert.deepEqual(removedProps(diff), []);
});

test('files outside packages/*/src/**/*.types.ts are ignored', () => {
  const diff = diffOf('apps/storybook/stories/Foo.types.ts', ['-  gone?: string;']) +
    diffOf('packages/core/src/components/FAB/FAB.tsx', ['-  actions?: FABAction[];']);
  assert.deepEqual(removedProps(diff), []);
});

test('changesets: breaking and migration paragraphs are read, frontmatter packages too', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helix-cs-'));
  fs.writeFileSync(path.join(dir, 'README.md'), '# not a changeset');
  fs.writeFileSync(path.join(dir, 'ok.md'),
    '---\n"@helixds/react": minor\n---\n\n**Breaking:** `max` is now `maxVisible`.\n\n**Migration:** `max={3}` → `maxVisible={3}`.\n');
  fs.writeFileSync(path.join(dir, 'missing.md'), '---\n"@helixds/react": minor\n---\n\n**Breaking:** `actions` is gone.\n');
  fs.writeFileSync(path.join(dir, 'plain.md'), '---\n"@helixds/tokens": patch\n---\n\nA fix.\n');
  const byFile = Object.fromEntries(readChangesets(dir).map(c => [c.file, c]));
  assert.deepEqual(Object.keys(byFile).sort(), ['missing.md', 'ok.md', 'plain.md']);
  assert.deepEqual(byFile['ok.md'].packages, ['@helixds/react']);
  assert.equal(byFile['ok.md'].breaking, '`max` is now `maxVisible`.');
  assert.equal(byFile['ok.md'].migration, '`max={3}` → `maxVisible={3}`.');
  assert.equal(byFile['missing.md'].migration, undefined);
  assert.equal(byFile['plain.md'].breaking, undefined);
});
