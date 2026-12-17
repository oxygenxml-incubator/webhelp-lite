/**
 * Two contracts of the reading stack that a contributed style sheet relies on:
 *
 * - `--wh-measure` is the one width token of the reading column. It is a
 *   design token on `:root`, and the Tailwind name `max-w-measure` reads it.
 * - The cell floor of a table is for the width rule of `TableFrame`. A table
 *   that an element component draws with its own `<table>` does not get it.
 */

import fs from 'node:fs';
import path from 'node:path';

import postcss from 'postcss';

import preset from '../tailwind-preset.cjs';

/**
 * @param {string} name A style sheet of `styles/`.
 * @returns {import('postcss').Root} The parsed sheet.
 */
function sheet(name) {
  return postcss.parse(fs.readFileSync(path.join(__dirname, '..', 'styles', name), 'utf8'));
}

/**
 * @param {import('postcss').Root} root A parsed sheet.
 * @param {string} property A property name.
 * @returns {string[]} The selector of each rule that sets the property.
 */
function selectorsSetting(root, property) {
  /** @type {string[]} */
  const selectors = [];
  root.walkDecls(property, (declaration) => selectors.push(/** @type {import('postcss').Rule} */ (declaration.parent).selector));
  return selectors;
}

describe('the reading measure', () => {
  it('is one design token on the root, which the Tailwind name reads', () => {
    expect(selectorsSetting(sheet('design-tokens.css'), '--wh-measure')).toEqual([':root']);
    expect(selectorsSetting(sheet('design-tokens.css'), '--wh-content-measure')).toEqual([]);
    expect(preset.theme.extend.maxWidth.measure).toBe('var(--wh-measure)');
  });

  it('keeps its value from the token on a topic, so a value on the root reaches the column', () => {
    expect(selectorsSetting(sheet('dita-content.css'), '--wh-measure')).not.toContain('.wh-topic');
  });
});

describe('the cell floor', () => {
  it('applies only to a table that TableFrame draws', () => {
    const tables = sheet('dita-tables.css');
    const floors = [];
    tables.walkDecls('min-width', (declaration) => {
      if (declaration.value.includes('--wh-cell-')) floors.push(/** @type {import('postcss').Rule} */ (declaration.parent).selector);
    });

    expect(floors.length).toBeGreaterThan(0);
    floors.forEach((selector) => expect(selector).toMatch(/dita-table-frame|data-measure/));
  });

  it('keeps the specificity of `.wh-topic td` for the base floor, so the floors of a tight or a scrolling table replace it', () => {
    expect(selectorsSetting(sheet('dita-tables.css'), 'min-width')).toContain('.wh-topic :where(.dita-table-frame) :is(th, td)');
  });
});
