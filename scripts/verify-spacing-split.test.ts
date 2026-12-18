import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSums, isSpacingSum } from './verify-spacing-split.ts';

test('a padding that adds spacing tokens in one box is caught', () => {
  assert.ok(isSpacingSum('0 calc(var(--helix-spacing-2xs) + var(--helix-spacing-3xs))'));
  assert.ok(isSpacingSum('calc(var(--helix-primitive-spacing-75) + var(--helix-spacing-xs))'));
});

test('a sum with anything else (a size, a multiplier, a negative margin) is left alone', () => {
  assert.ok(!isSpacingSum('var(--helix-spacing-2xs)'));
  assert.ok(!isSpacingSum('calc(var(--helix-checkbox-size) + var(--helix-primitive-spacing-50))'));
  assert.ok(!isSpacingSum('calc(var(--helix-modal-closeInset) * 2 + 40px)'));
  assert.ok(!isSpacingSum('calc(-1 * var(--helix-spacing-2xs))'));
});

test('findSums names the part and the property', () => {
  const css = '[data-helix-part="x"] {\n  padding: 0 calc(var(--helix-spacing-2xs) + var(--helix-spacing-3xs));\n  margin: calc(var(--helix-spacing-2xs) + var(--helix-spacing-3xs));\n}';
  assert.deepEqual(findSums(css).map(f => [f.part, f.property, f.line]), [['x', 'padding', 2]]);
});
