/**
 * The recipes of `skills/webhelp-lite-element-component/references/recipes.md`
 * hydrate with no mismatch, and their controls work. Each test renders the
 * DITA source of a recipe to HTML, hydrates the HTML with the same tree, as
 * the page script does, and uses the controls.
 */

import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { DIAGRAM_LIBRARY, PRISM_LIBRARY, recipeFrame, recipeRegistry, recipeTopic } from '../util/element-recipes.js';

/**
 * Render the DITA source of a recipe to HTML, and hydrate it.
 *
 * @param {number} number The number of the recipe.
 * @param {{libraries?: Record<string, string>, copies?: number}} [options] The libraries, and the copies of the source.
 * @returns {Promise<HTMLElement>} The hydrated container.
 */
async function hydrateRecipe(number, { libraries, copies } = {}) {
  const tree = recipeFrame(recipeTopic(number, copies), recipeRegistry(number, libraries));
  const container = document.createElement('div');
  container.innerHTML = renderToString(tree);
  document.body.append(container);
  await act(async () => {
    render(tree, { container, hydrate: true });
  });
  return container;
}

/**
 * @param {HTMLElement} container The hydrated container.
 * @returns {string[]} The text of the first cell of each body row.
 */
const firstColumn = (container) => [...container.querySelectorAll('tbody tr')].map((row) => row.cells[0].textContent);

describe('the element component recipes in the browser', () => {
  /** @type {jest.SpyInstance} */
  let consoleError;

  beforeEach(() => {
    window.localStorage.clear();
    consoleError = jest.spyOn(console, 'error');
  });

  afterEach(() => {
    // A hydration mismatch and a nesting error are console errors.
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    document.body.innerHTML = '';
  });

  it('1 hydrates the highlighted code', async () => {
    const container = await hydrateRecipe(1, { libraries: { 'vendor/prism.js': PRISM_LIBRARY } });
    expect(container.querySelector('code .token.keyword').textContent).toBe('public');
  });

  it('2 sorts the rows by the column that the reader clicks, and reverses the order on a second click', async () => {
    const container = await hydrateRecipe(2);
    const daysButton = () => container.querySelectorAll('thead button')[1];
    expect(firstColumn(container)).toEqual(['Rose', 'Tulip', 'Daisy']);
    await act(async () => fireEvent.click(daysButton()));
    expect(firstColumn(container)).toEqual(['Daisy', 'Rose', 'Tulip']);
    expect(daysButton().dataset.order).toBe('ascending');
    await act(async () => fireEvent.click(daysButton()));
    expect(firstColumn(container)).toEqual(['Tulip', 'Rose', 'Daisy']);
    expect(daysButton().dataset.order).toBe('descending');
  });

  it('3 shows the tab that the reader selects in every tab group, and stores the selection', async () => {
    const container = await hydrateRecipe(3, { copies: 2 });
    const visiblePanels = () => [...container.querySelectorAll('[role="tabpanel"]:not([hidden])')].map((panel) => panel.textContent);
    expect(visiblePanels()).toEqual(['System.out.println("Hi");', 'System.out.println("Hi");']);
    await act(async () => fireEvent.click(container.querySelectorAll('[role="tab"]')[1]));
    expect(visiblePanels()).toEqual(['print("Hi")', 'print("Hi")']);
    expect(window.localStorage.getItem('example-tabs-label')).toBe('Python');
    await act(async () => fireEvent.keyDown(container.querySelector('[role="tablist"]'), { key: 'ArrowRight' }));
    expect(visiblePanels()).toEqual(['System.out.println("Hi");', 'System.out.println("Hi");']);
    expect(document.activeElement.textContent).toBe('Java');
  });

  it('3 shows the stored tab after the hydration', async () => {
    window.localStorage.setItem('example-tabs-label', 'Python');
    const container = await hydrateRecipe(3);
    expect(container.querySelector('[role="tabpanel"]:not([hidden])').textContent).toBe('print("Hi")');
  });

  it('5 folds the section in a details element', async () => {
    const container = await hydrateRecipe(5);
    expect(container.querySelector('section > details > summary > h2').textContent).toBe('Advanced options');
  });

  it('6 draws the diagram as an image after the hydration', async () => {
    const container = await hydrateRecipe(6, { libraries: { 'vendor/mermaid.cjs': DIAGRAM_LIBRARY } });
    const image = await waitFor(() => {
      const drawn = container.querySelector('img.example-diagram');
      expect(drawn).not.toBeNull();
      return drawn;
    });
    expect(image.alt).toBe('graph LR; Draft --> Review --> Publish');
    expect(decodeURIComponent(image.src)).toMatch(/^data:image\/svg\+xml;charset=utf-8,<svg .*<text>graph LR; Draft --> Review --> Publish<\/text><\/svg>$/);
    expect(container.querySelector('pre')).toBeNull();
  });

  it('7 stores the check of a step, and shows it when the page opens again', async () => {
    let container = await hydrateRecipe(7);
    await act(async () => fireEvent.click(container.querySelector('input[type="checkbox"]')));
    expect(container.querySelector('input[type="checkbox"]').checked).toBe(true);
    document.body.innerHTML = '';
    container = await hydrateRecipe(7);
    expect([...container.querySelectorAll('input[type="checkbox"]')].map((input) => input.checked)).toEqual([true, false]);
  });
});
