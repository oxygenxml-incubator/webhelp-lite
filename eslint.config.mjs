/**
 * ESLint configuration of the repository: `npm run quality:lint`.
 *
 * The rules come from ESLint and from its plugins for React, JSDoc, imports,
 * security, and SonarJS. A warning fails the run (`--max-warnings 0`). A
 * finding that stays names its reason in an `eslint-disable` comment.
 *
 * ESLint 9, not 10: `eslint-plugin-react` declares no ESLint 10 support yet.
 *
 * See `docs/architecture/code-organization.md`.
 */

import js from '@eslint/js';
import globals from 'globals';
import importPlugin from 'eslint-plugin-import';
import jsdoc from 'eslint-plugin-jsdoc';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import security from 'eslint-plugin-security';
import sonarjs from 'eslint-plugin-sonarjs';

/**
 * The plugins that each plugin imports (`docs/CONSTITUTION.md`, rule 3).
 * `templates` is the optional DITA-OT plugin: no other plugin imports it.
 */
const PLUGIN_IMPORTS = {
  core: [],
  elements: ['core'],
  webhelp: ['core', 'elements'],
  templates: ['core'],
};

/** Globs that hold test code. */
const TEST_SOURCES = ['**/tests/**/*.{js,jsx,cjs,mjs}', '**/*.test.{js,jsx}'];

/** Globs that hold build and tooling scripts. */
const SCRIPT_SOURCES = ['scripts/**/*.{js,cjs,mjs}', '*.{js,cjs,mjs}'];

/** The rules of every file. */
const RULES = {
  ...js.configs.recommended.rules,
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
  eqeqeq: ['error', 'smart'],
  'no-var': 'error',
  'prefer-const': ['error', { destructuring: 'all' }],
  'no-return-await': 'error',
  'no-unused-private-class-members': 'error',
  'no-useless-assignment': 'error',

  // Size and complexity, with the SonarSource defaults.
  complexity: ['error', { max: 15 }],
  'sonarjs/cognitive-complexity': ['error', 15],
  'max-params': ['error', 5],
  'max-depth': ['error', 4],
  'max-nested-callbacks': ['error', 4],
  'max-statements': ['error', 40],
  'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true, IIFEs: true }],

  // React.
  'react-hooks/rules-of-hooks': 'error',
  'react-hooks/exhaustive-deps': 'error',
  'react/jsx-uses-vars': 'error',
  'react/jsx-uses-react': 'error',
  'react/jsx-key': 'error',
  'react/no-children-prop': 'error',
  'react/no-direct-mutation-state': 'error',

  // JSDoc. `no-undefined-types` marks a name that only a JSDoc type reads as used.
  'jsdoc/require-jsdoc': ['error', {
    publicOnly: true,
    require: {
      FunctionDeclaration: true,
      ClassDeclaration: true,
      MethodDefinition: true,
      ArrowFunctionExpression: true,
      FunctionExpression: true,
    },
  }],
  'jsdoc/require-param': 'error',
  'jsdoc/require-returns': 'error',
  'jsdoc/check-types': 'error',
  'jsdoc/no-undefined-types': ['error', { disableReporting: true, markVariablesAsUsed: true }],

  // Defects that SonarJS finds.
  ...sonarjs.configs.recommended.rules,
  // Style rules: they name no defect.
  'sonarjs/todo-tag': 'off',
  'sonarjs/no-nested-conditional': 'off',
  'sonarjs/function-return-type': 'off',
  'sonarjs/no-nested-template-literals': 'off',
  'sonarjs/concise-regex': 'off',
  'sonarjs/regex-complexity': 'off',
  // `no-unused-vars` covers it, and an unused name of a rest destructuring drops a key on purpose.
  'sonarjs/no-unused-vars': 'off',
  // It reports a one-line `if (…) throw …; return …;`, which is not a defect.
  'sonarjs/no-unenclosed-multiline-block': 'off',
  // It reports a `for` loop whose condition reads a value that the body changes.
  'sonarjs/misplaced-loop-counter': 'off',
  // A review rule: SonarSource grades it as a hotspot, not as a bug.
  'sonarjs/super-linear-regex': 'off',

  // Security.
  ...security.configs.recommended.rules,
  // It reports every computed property read, so it names no defect.
  'security/detect-object-injection': 'off',
  // It grades a pattern by star height alone, so it reports anchored patterns
  // with disjoint alternatives. `sonarjs/slow-regex` finds the real defect.
  'security/detect-unsafe-regex': 'off',
};

export default [
  {
    ignores: [
      '**/node_modules/**', '**/coverage/**', '**/dist/**', '**/target/**', '**/tmp/**',
      'dita-ot/**', '**/tests/inputs/**', '**/__snapshots__/**',
      // The published site of an example: build output, as `.gitignore` says.
      'examples/*/out/**', 'examples/*/build/**',
    ],
  },
  {
    files: ['**/*.{js,jsx,cjs,mjs}'],
    plugins: { sonarjs, security, jsdoc, react, 'react-hooks': reactHooks, import: importPlugin },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.node, ...globals.browser },
    },
    settings: {
      react: { version: 'detect' },
      // A weak type fails the run. Name the type instead.
      jsdoc: {
        preferredTypes: {
          any: { message: 'Do not use `any`. Name the type.' },
          '*': { message: 'Do not use `*`. Name the type.' },
          unknown: { message: 'Do not use `unknown`. Name the type.' },
        },
      },
    },
    rules: RULES,
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
  ...Object.entries(PLUGIN_IMPORTS).map(([plugin, imported]) => ({
    files: [`plugins/${plugin}/src/**/*.{js,jsx,mjs}`],
    rules: {
      // The dependency direction: `core` ← `elements` ← `webhelp`, and `core` ← `templates`.
      'no-restricted-imports': ['error', {
        patterns: Object.keys(PLUGIN_IMPORTS).filter((other) => other !== plugin && !imported.includes(other)).map((other) => ({
          group: [packageName(other), `${packageName(other)}/*`],
          message: `${plugin} does not import ${other}.`,
        })),
      }],
      // A plugin imports another plugin through its package name only.
      'import/no-relative-packages': 'error',
    },
  })),
  {
    files: TEST_SOURCES,
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
    rules: {
      // A suite is one long function body, and it repeats literals and setup blocks.
      'max-lines-per-function': 'off',
      'max-statements': 'off',
      'max-nested-callbacks': ['error', 6],
      'jsdoc/require-jsdoc': 'off',
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
      'sonarjs/no-duplicate-string': 'off',
      'sonarjs/no-identical-functions': 'off',
      // The element suites call `describeCases`, which this rule does not see.
      'sonarjs/no-empty-test-file': 'off',
      // The suites hold URLs as test data.
      'sonarjs/no-clear-text-protocols': 'off',
      'security/detect-non-literal-fs-filename': 'off',
      'security/detect-non-literal-regexp': 'off',
    },
  },
  {
    files: SCRIPT_SOURCES,
    rules: {
      'max-statements': ['error', 100],
      'max-lines-per-function': 'off',
      'security/detect-child-process': 'off',
      'security/detect-non-literal-fs-filename': 'off',
      'security/detect-non-literal-regexp': 'off',
      'security/detect-non-literal-require': 'off',
      'sonarjs/os-command': 'off',
      'sonarjs/no-os-command-from-path': 'off',
    },
  },
];

/**
 * @param {string} plugin A folder name under `plugins/`.
 * @returns {string} The npm package name of the plugin.
 */
function packageName(plugin) {
  return plugin === 'webhelp' ? '@oxygenxml/webhelp-lite' : `@oxygenxml/webhelp-lite-${plugin}`;
}
