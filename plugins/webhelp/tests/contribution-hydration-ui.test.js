/**
 * The templates of the example contribution plugins hydrate with no mismatch,
 * and their controls then work.
 *
 * The render uses the modules it compiled. The hydration runs the
 * contributions script that the render wrote, in the page window, as the
 * page script does (`src/client.jsx`).
 */

import { act, fireEvent } from '@testing-library/react';

import { CONTRIBUTIONS_GLOBAL, CONTRIBUTIONS_SCRIPT, CONTRIBUTION_IMPORTS, Contributions } from '../src/page/tree.jsx';
import { ContributionSet } from '../src/server/contributions.js';
import { readExampleContributions } from './util/example-contributions.js';
import { hydratePage, openSite, watchConsoleErrors } from './util/static-fixture-site.jsx';

/** A resolved topic with a code block, in place of the `care` topic file. */
const CODE_TOPIC = [
  '<topic class="- topic/topic " id="care">',
  '<title class="- topic/title ">Care and Preparation</title>',
  '<body class="- topic/body "><codeblock class="+ topic/pre pr-d/codeblock ">npm install flowers</codeblock></body>',
  '</topic>',
].join('');

describe('contributed templates', () => {
  /** @type {import('./util/static-fixture-site.jsx').FixtureSite} */
  let fixture;
  const unexpectedErrors = watchConsoleErrors();

  beforeAll(async () => {
    const set = new ContributionSet(await readExampleContributions());
    const script = set.files().find((file) => file.path === CONTRIBUTIONS_SCRIPT);
    // An indirect eval runs the script in the page window, like a script element.
    (0, eval)(script.text);
    const server = await openSite(set.contributions);
    // The renderer keeps the modules of the render; the hydration takes the page modules.
    fixture = { ...server, contributions: Contributions.instantiate(window[CONTRIBUTIONS_GLOBAL], CONTRIBUTION_IMPORTS) };
  }, 60000);

  it.each([
    ['the landing page', ''],
    ['a topic page', 'topics/care.html'],
  ])('hydrate %s with no mismatch', async (label, routeHref) => {
    await hydratePage(fixture, routeHref);
    expect(unexpectedErrors()).toEqual([]);
  });

  it('answer the feedback question on a topic page', async () => {
    const { container } = await hydratePage(fixture, 'topics/care.html');
    await act(async () => fireEvent.click(container.querySelector('.example-feedback button')));
    expect(container.querySelector('.example-feedback [role="status"]').textContent)
      .toBe('Thank you. You answered “yes” for “Care and Preparation”.');
  });

  it('close the announcement on the landing page', async () => {
    const { container } = await hydratePage(fixture, '');
    await act(async () => fireEvent.click(container.querySelector('.example-announcement button')));
    expect(container.querySelector('.example-announcement')).toBeNull();
  });

  it('copy the text of a code block, and keep the code block of WebHelp', async () => {
    jest.useFakeTimers();
    const writeText = jest.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { container } = await hydratePage(fixture, 'topics/care.html', CODE_TOPIC);
    const block = container.querySelector('.example-copy-code');
    expect(block.querySelector('pre').textContent).toBe('npm install flowers');
    await act(async () => fireEvent.click(block.querySelector('button')));
    expect(writeText).toHaveBeenCalledWith('npm install flowers');
    expect(block.querySelector('button').textContent).toBe('Copied');
    await act(async () => jest.runOnlyPendingTimers());
    expect(block.querySelector('button').textContent).toBe('Copy');
    jest.useRealTimers();
  });
});
