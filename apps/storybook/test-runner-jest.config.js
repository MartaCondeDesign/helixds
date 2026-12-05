// Jest config for `test-storybook` (picked up from this folder by name). The test-runner's own config, plus one
// retry per story: a story is retried on a fresh page when it fails, so one slow or interrupted check (a page
// still busy from the previous story: "Execution context was destroyed", "Axe is already running") doesn't fail
// it, or the stories after it. A real failure fails every attempt and is still reported.
const { getJestConfig } = require('@storybook/test-runner');

const base = getJestConfig();

module.exports = {
  ...base,
  setupFilesAfterEnv: [...(base.setupFilesAfterEnv ?? []), '<rootDir>/apps/storybook/.storybook/jest-retry.js'],
};
