import { TopicRouteTable } from '../../plugins/core/src/index.js';
import { el } from '../util/topic-tree-builders.js';
import { renderTopic } from './test-host.js';

const routes = new TopicRouteTable(
  { mapPath: 'map.ditamap' },
  new Map([['topics/b.dita', 'topics/b.html']]),
  new Map([['topics/b.html', 'topics/b.dita']]),
);
const frame = {
  topicRouteResolver: routes,
  topicResolution: { topicPath: 'topics/a.dita' },
  topicBasePath: '/wh/topics',
};
const links = [
  el('xref', { href: 'b.dita#b/p1' }, 'B'),
  el('xref', { href: 'https://example.com', scope: 'external' }, 'Web'),
];

describe('link resolver port', () => {
  it('gives the route of the route table with no host', () => {
    expect(renderTopic(links, frame)).toBe(
      '<a href="/wh/topics/b.html#b__p1">B</a><a href="https://example.com">Web</a>',
    );
  });

  it('gives the URL of the link resolver of the host', () => {
    const targets = [];
    const linkResolver = (target) => {
      targets.push(target);
      return target.scope === 'external' ? null : `#anchor-${target.defaultUrl.split('/').pop()}`;
    };
    expect(renderTopic(links, { ...frame, linkResolver })).toBe(
      '<a href="#anchor-b.html#b__p1">B</a><span>Web</span>',
    );
    expect(targets[0]).toMatchObject({ href: 'b.dita#b/p1', topicPath: 'topics/a.dita', scope: null });
  });
});
