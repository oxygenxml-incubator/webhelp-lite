/**
 * A static page hydrates with no mismatch, and its controls then work.
 *
 * `renderSite` renders a page with `createPageRenderer`, and the page script
 * hydrates it with the same `StaticPageTree`, the hook values the render
 * wrote, and the topic state it reads from the page
 * (`src/client.jsx`). Any difference between the two
 * renders makes React drop the server markup and render the page again, so
 * this suite hydrates the server markup of real pages of the flowers input
 * and fails on any hydration error.
 */

import { act, fireEvent } from '@testing-library/react';

import { hydratePage, openSite, watchConsoleErrors } from './util/static-fixture-site.jsx';

/**
 * The labels of the table of contents entries on screen.
 *
 * @param {HTMLElement} container The page.
 * @returns {string[]} The labels.
 */
function tocLabels(container) {
  return [...container.querySelectorAll('[data-scope="toc"][data-part="item-link"]')].map((link) => link.textContent);
}

describe('static page hydration', () => {
  /** @type {FixtureSite} */
  let fixture;
  const unexpectedErrors = watchConsoleErrors();

  beforeAll(async () => {
    fixture = await openSite();
  }, 60000);

  it.each([
    ['the landing page', ''],
    ['a topic page', 'topics/flowers/iris.html'],
    ['a task page', 'tasks/pruning.html'],
  ])('hydrates %s with no mismatch', async (label, routeHref) => {
    await hydratePage(fixture, routeHref);

    expect(unexpectedErrors()).toEqual([]);
  });

  it('keeps the id the render wrote on a section heading that has none', async () => {
    const { container } = await hydratePage(fixture, 'topics/flowers/iris.html');
    // A heading inside `nav`, such as the related links title, is not a section.
    const ids = [...container.querySelectorAll('[data-scope="topic"][data-part="content"] h2')]
      .filter((heading) => !heading.closest('nav'))
      .map((heading) => heading.id);

    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every(Boolean)).toBe(true);
  });

  it('opens a table of contents group in place after the hydration', async () => {
    const { container } = await hydratePage(fixture, 'topics/flowers/gardenia.html');
    const spring = [...container.querySelectorAll('[data-scope="toc"][data-part="item-link"]')]
      .find((link) => link.textContent === 'Spring Flowers');
    expect(tocLabels(container)).not.toContain('Iris');

    await act(async () => {
      fireEvent.click(spring.closest('[data-part="item"]').querySelector('[data-part="item-indicator"]'));
    });

    expect(tocLabels(container)).toContain('Iris');
  });

  it('marks the topic on screen and opens the groups that hold it', async () => {
    const { container } = await hydratePage(fixture, 'topics/flowers/iris.html');
    const current = container.querySelector('[data-scope="toc"][data-part="item-link"][aria-current="page"]');

    expect(current?.textContent).toBe('Iris');
    expect(tocLabels(container)).toEqual(expect.arrayContaining(['Seasonal Flowers', 'Spring Flowers', 'Iris']));
  });
});
