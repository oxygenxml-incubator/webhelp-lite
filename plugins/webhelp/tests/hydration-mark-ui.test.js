/**
 * The page script marks the `html` element when the hydration is complete, so
 * a check script can wait for the controls of a customization module to work.
 */

import { render } from '@testing-library/react';
import { createElement, useEffect } from 'react';

import { HydrationMark } from '../src/client.jsx';
import { HYDRATED_ATTRIBUTE } from '../src/page/contract.js';

describe('the hydration mark', () => {
  afterEach(() => document.documentElement.removeAttribute(HYDRATED_ATTRIBUTE));

  it('marks the html element after the effects of the page, and draws the page as it is', () => {
    const marksSeenByPage = [];
    function Page() {
      useEffect(() => {
        marksSeenByPage.push(document.documentElement.hasAttribute(HYDRATED_ATTRIBUTE));
      }, []);
      return createElement('p', null, 'Topic');
    }

    const { container } = render(createElement(HydrationMark, null, createElement(Page)));

    expect(container.innerHTML).toBe('<p>Topic</p>');
    expect(marksSeenByPage).toEqual([false]);
    expect(document.documentElement.hasAttribute(HYDRATED_ATTRIBUTE)).toBe(true);
  });
});
