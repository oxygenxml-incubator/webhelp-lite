/**
 * The Tailwind configuration of the style sheet of the element rendering
 * templates. The content scan covers the rendering primitives and the built-in
 * configuration files.
 * `scripts/lib/templates.mjs` compiles the style sheet with this file.
 */

const path = require('path');

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('@oxygenxml/webhelp-lite-elements/tailwind-preset')],
  content: [path.join(__dirname, 'src/**/*.{js,jsx,json}')],
  corePlugins: { preflight: false },
  plugins: [],
};
