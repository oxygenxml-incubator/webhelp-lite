import { createElement } from 'react';

import { el } from '../util/topic-tree-builders.js';
import { renderTopic } from './test-host.js';

const frame = { topicBasePath: '/wh/local/pub/topics' };
const link = [el('xref', { href: 'b.dita' }, 'B')];

describe('navigation port', () => {
  it('renders a plain anchor for a route with no host', () => {
    expect(renderTopic(link, frame)).toBe('<a href="/wh/local/pub/topics/b.html">B</a>');
  });

  it('renders the link component of the host for a route', () => {
    function HostLink({ href, children }) {
      return createElement('a', { href, 'data-router': 'yes' }, children);
    }
    expect(renderTopic(link, { ...frame, navigationLink: HostLink }))
      .toBe('<a href="/wh/local/pub/topics/b.html" data-router="yes">B</a>');
  });
});
