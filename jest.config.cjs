const path = require('node:path');

// `<rootDir>` expands to a native path. On Windows that puts backslashes into a
// `testMatch` glob, where micromatch reads them as escapes. Build the globs from
// a forward-slash root instead.
const ROOT_GLOB = __dirname.split(path.sep).join('/');

// `.mjs` is here for the tooling under `scripts/`.
const TRANSFORM = {
  '^.+\\.[jt]sx?$': 'babel-jest',
  '^.+\\.mjs$': 'babel-jest',
};

// A test file that ends in `-ui.test.js` needs a DOM. Every other test runs in
// a plain Node process, the way the render runs at build time.
const UI_TESTS = [
  `${ROOT_GLOB}/tests/**/*-ui.test.js`,
  `${ROOT_GLOB}/plugins/*/tests/**/*-ui.test.js`,
];
const NODE_TESTS = [
  `${ROOT_GLOB}/tests/**/!(*-ui).test.js`,
  `${ROOT_GLOB}/plugins/*/tests/**/!(*-ui).test.js`,
];

const COMMON = {
  rootDir: __dirname,
  transform: TRANSFORM,
  transformIgnorePatterns: ['/node_modules/'],
  testPathIgnorePatterns: ['/node_modules/'],
};

const projects = [
  {
    ...COMMON,
    displayName: 'node',
    testEnvironment: 'node',
    testMatch: NODE_TESTS,
  },
  {
    ...COMMON,
    displayName: 'jsdom',
    testEnvironment: 'jsdom',
    testMatch: UI_TESTS,
    setupFiles: ['<rootDir>/tests/setup/jsdom-setup.js'],
    setupFilesAfterEnv: ['<rootDir>/tests/setup/jsdom-matchers.js'],
  },
];

module.exports = { projects };
