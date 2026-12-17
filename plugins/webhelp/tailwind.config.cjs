/**
 * The Tailwind configuration of the WebHelp Lite style sheet.
 *
 * The design-token names come from the preset of `@oxygenxml/webhelp-lite-elements`.
 * The content scan covers every plugin that writes class names: the parts and
 * the skin of this plugin, and the element components.
 * `scripts/build-bundles.mjs` compiles the style sheet with this file.
 */

const path = require('path');

const PLUGINS_DIR = path.resolve(__dirname, '..');

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('@oxygenxml/webhelp-lite-elements/tailwind-preset')],
  // The components follow the theme through the design-token names, so `dark:`
  // is rare. It names the dark palettes of `src/page/contract.js`.
  darkMode: ['variant', [
    ':root[data-theme="midnight"] &',
    ':root[data-theme="evergreen"] &',
  ]],
  content: [
    path.join(PLUGINS_DIR, 'webhelp/src/**/*.{js,jsx}'),
    path.join(PLUGINS_DIR, 'elements/src/**/*.{js,jsx}'),
    path.join(PLUGINS_DIR, 'core/src/**/*.{js,jsx}'),
  ],
  plugins: [],
};
