/**
 * The recipes of `skills/webhelp-lite-element-component/references/recipes.md`
 * render at build time: in a plain JavaScript context with no window, as the
 * render in GraalJS does. `element-recipes-ui.test.js` hydrates the same
 * output and uses its controls.
 */

import { renderToString } from 'react-dom/server';

import { DIAGRAM_LIBRARY, PRISM_LIBRARY, recipeFrame, recipeRegistry, recipeTopic } from '../util/element-recipes.js';

/**
 * @param {number} number The number of the recipe.
 * @param {Record<string, string>} [libraries] The library sources, by path relative to the module.
 * @returns {string} The HTML of the DITA source of the recipe.
 */
const render = (number, libraries) => renderToString(recipeFrame(recipeTopic(number), recipeRegistry(number, libraries)));

describe('the element component recipes at build time', () => {
  it('render with no window', () => {
    expect(typeof window).toBe('undefined');
  });

  it('1 highlights the code of a code block with Prism, in the pre of WebHelp', () => {
    const html = render(1, { 'vendor/prism.js': PRISM_LIBRARY });
    expect(html).toContain('<pre class="codeblock" data-wh-codeblock="true"><code><span class="token keyword">public</span>');
    expect(html).toContain('<span class="token comment">/* A comment */</span>');
  });

  it('2 puts a sort button in each head cell, and keeps the authored order of the rows', () => {
    const html = render(2);
    expect(html).toContain('<button type="button" class="example-sort" data-order="none">Days to bloom</button>');
    expect(html.indexOf('Rose')).toBeLessThan(html.indexOf('Tulip'));
    expect(html.indexOf('Tulip')).toBeLessThan(html.indexOf('Daisy'));
  });

  it('3 renders a tab for each figure, and shows the first panel', () => {
    const html = render(3);
    expect(html).toMatch(/<button type="button" role="tab" id="[^"]+" aria-selected="true"[^>]*>Java<\/button>/);
    expect(html).toMatch(/<div role="tabpanel" id="[^"]+" aria-labelledby="[^"]+" hidden="">.*print\(&quot;Hi&quot;\)/);
  });

  it('5 renders the section title as the summary of a details element', () => {
    expect(render(5)).toMatch(/<section[^>]*><details class="example-fold"><summary><h2[^>]*>Advanced options<\/h2><\/summary>/);
  });

  it('6 renders the source of the diagram as a code block', () => {
    expect(render(6, { 'vendor/mermaid.cjs': DIAGRAM_LIBRARY })).toContain('<pre class="codeblock"');
  });

  it('7 puts a check box before the content of each step', () => {
    expect(render(7)).toMatch(/<li[^>]*><input type="checkbox" class="example-step-check" aria-label="Done"\/>/);
  });
});
