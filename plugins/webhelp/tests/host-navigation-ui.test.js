/**
 * The host navigation port: `PublicationLink` writes the address of a route and
 * navigates through the port, and `useNavigate()` gives a customization module
 * the `navigate` function of the port.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { HostNavigationPort, HostNavigationProvider, PublicationLink } from '../src/page/host.jsx';
import { useNavigate } from '../src/skin.jsx';

/**
 * Render a tree under a host navigation port that records each navigation.
 *
 * @param {import('react').ReactElement} tree The tree.
 * @returns {string[]} The routes that the port opened, in order.
 */
function renderWithPort(tree) {
  const opened = [];
  const port = new HostNavigationPort({
    hrefFor: (route) => `site/${route}`,
    navigate: (route) => opened.push(route),
    currentHref: 'topics/a.html',
    setDocumentTitle: () => {},
  });
  render(createElement(HostNavigationProvider, { value: port }, tree));
  return opened;
}

/**
 * A button that opens one route from a click handler, as a module does after a key press.
 *
 * @param {{ route: string }} props The route.
 * @returns {import('react').ReactElement} The button.
 */
function OpenButton({ route }) {
  const navigate = useNavigate();
  return createElement('button', { type: 'button', onClick: () => navigate(route) }, 'Next');
}

describe('host navigation port', () => {
  it('gives a module the navigate function of the port', () => {
    const opened = renderWithPort(createElement(OpenButton, { route: 'topics/b.html' }));

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(opened).toEqual(['topics/b.html']);
  });

  it('writes the address of a route on a publication link, and navigates on a plain click only', () => {
    const opened = renderWithPort(createElement(PublicationLink, { href: 'topics/b.html' }, 'B'));
    const link = screen.getByRole('link', { name: 'B' });

    expect(link.getAttribute('href')).toBe('site/topics/b.html');
    fireEvent.click(link, { ctrlKey: true });
    fireEvent.click(link);

    expect(opened).toEqual(['topics/b.html']);
  });
});
