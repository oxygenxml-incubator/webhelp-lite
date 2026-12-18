/**
 * The rules of the reading area (`styles/app-shell.css`) against the rules of
 * the reading stack (`@oxygenxml/webhelp-lite-elements/styles`).
 *
 * The site style sheet holds the chrome bundle first and the reading stack
 * after it, so a reading stack rule wins a tie of specificity. These tests
 * check that the two chrome rules below outrank the reading stack rules that
 * they must beat:
 *
 * - the rule that puts each child of the reading column in the middle, against
 *   the `margin` of a rule such as `.wh-topic ul`. The paragraph rule outranks
 *   it, so that rule sets only the block margins;
 * - the rule that removes the list look from the landing cards, against the
 *   rules of `.wh-topic ul` and `.wh-topic li`.
 */

import fs from 'node:fs';
import path from 'node:path';

import postcss from 'postcss';

const APP_SHELL = path.join(__dirname, '..', 'styles', 'app-shell.css');
const READING_SHEETS = ['dita-content.css', 'dita-lists.css', 'dita-tables.css', 'dita-code.css', 'dita-annotations.css']
  .map((name) => require.resolve(`@oxygenxml/webhelp-lite-elements/styles/${name}`));
/** The properties that set an inline margin. */
const INLINE_MARGINS = ['margin', 'margin-left', 'margin-right', 'margin-inline', 'margin-inline-start', 'margin-inline-end'];

/**
 * One style rule, with the names of the properties that it sets.
 *
 * @typedef {object} StyleRule
 * @property {string} selector One selector of the rule.
 * @property {string[]} properties The properties of the rule.
 */

/**
 * @param {string} file A style sheet.
 * @returns {StyleRule[]} Each selector of each rule, with the properties of the rule.
 */
function styleRules(file) {
  /** @type {StyleRule[]} */
  const rules = [];
  postcss.parse(fs.readFileSync(file, 'utf8')).walkRules((rule) => {
    const properties = rule.nodes.filter((node) => node.type === 'decl').map((node) => /** @type {import('postcss').Declaration} */ (node).prop);
    rule.selectors.forEach((selector) => rules.push({ selector, properties }));
  });
  return rules;
}

/**
 * The specificity of a selector with no `:is`, `:where`, `:has`, or `:not`.
 *
 * @param {string} selector The selector.
 * @returns {number[]} The ids, the classes, attributes, and pseudo-classes, and the elements.
 */
function specificity(selector) {
  const attributes = selector.match(/\[[^\]]*\]/g) ?? [];
  const rest = selector.replace(/\[[^\]]*\]/g, ' ');
  const ids = rest.match(/#[\w-]+/g) ?? [];
  // A class, or a pseudo-class with one colon. `::before` is an element.
  const classes = rest.match(/(?<!:)(?:\.|:(?!:))[\w-]+/g) ?? [];
  const elements = rest.replace(/[#.:]+[\w-]+/g, ' ').match(/[a-z][\w-]*/gi) ?? [];
  return [ids.length, attributes.length + classes.length, elements.length];
}

/**
 * @param {string} selector A selector.
 * @param {string} other Another selector.
 * @returns {boolean} True when the first selector has the higher specificity.
 */
function outranks(selector, other) {
  const [a, b] = [specificity(selector), specificity(other)];
  const index = a.findIndex((value, at) => value !== b[at]);
  return index >= 0 && a[index] > b[index];
}

/**
 * @param {string} pattern A regular expression for the whole selector.
 * @param {string[]} properties Property names.
 * @returns {string[]} The selectors of the reading stack that match and set one of the properties.
 */
function readingSelectors(pattern, properties) {
  const whole = new RegExp(`^${pattern}$`);
  return READING_SHEETS.flatMap(styleRules)
    .filter((rule) => whole.test(rule.selector) && rule.properties.some((property) => properties.includes(property)))
    .map((rule) => rule.selector);
}

/**
 * @param {string} property A property name.
 * @returns {string} The one selector of `app-shell.css` that sets the property.
 */
function shellSelector(property) {
  const [rule, ...others] = styleRules(APP_SHELL).filter((candidate) => candidate.properties.includes(property));
  expect(others).toEqual([]);
  return rule.selector;
}

describe('the reading area styles', () => {
  it('reads the specificity of a simple selector', () => {
    expect(specificity('.wh-topic p')).toEqual([0, 1, 1]);
    expect(specificity('.wh-reading-area.wh-topic > *')).toEqual([0, 2, 0]);
    expect(specificity('.wh-topic [data-scope="publication"][data-part="cards"] > li')).toEqual([0, 3, 1]);
  });

  it('keeps a child of the reading column in the middle, also a heading or a list', () => {
    const centring = styleRules(APP_SHELL).filter((rule) => rule.properties.includes('margin-inline')).map((rule) => rule.selector);
    const margins = readingSelectors('\\.wh-topic [a-z0-9]+', INLINE_MARGINS);

    // The topic column and the landing column of the static site.
    expect(centring).toEqual(['.wh-reading-area.wh-topic > *', '.wh-reading-area.wh-landing-column > *']);
    expect(margins).toEqual(expect.arrayContaining(['.wh-topic h2', '.wh-topic ul']));
    margins.forEach((selector) => expect([selector, outranks(centring[0], selector)]).toEqual([selector, true]));
  });

  it('keeps a paragraph in the middle: the paragraph rule outranks the centring rule, so it sets no inline margin', () => {
    expect(readingSelectors('\\.wh-topic :is\\(p, div\\.p\\)', ['margin-block'])).toHaveLength(1);
    expect(readingSelectors('\\.wh-topic :is\\(p, div\\.p\\)', INLINE_MARGINS)).toEqual([]);
  });

  it('removes the bullets, the indent, and the item gaps of the reading stack from the landing cards', () => {
    const cards = shellSelector('list-style');
    const items = styleRules(APP_SHELL).find((rule) => rule.selector.startsWith(cards) && rule.selector !== cards).selector;
    const lists = readingSelectors('\\.wh-topic ul', ['list-style', 'list-style-type', 'padding-inline-start', 'margin']);
    const listItems = readingSelectors('\\.wh-topic li', ['margin']);

    expect(lists.length).toBeGreaterThan(0);
    lists.forEach((selector) => expect(outranks(cards, selector)).toBe(true));
    expect(listItems.length).toBeGreaterThan(0);
    listItems.forEach((selector) => expect(outranks(items, selector)).toBe(true));
  });
});
