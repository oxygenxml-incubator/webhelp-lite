import { PublicationRoute, TopicRouteTable, UriPath } from '../src/routes.js';

function flowersTable() {
  return new TopicRouteTable(
    { mapPath: 'flowers.ditamap' },
    new Map([['topics/care.dita', 'topics/care.html'], ['concepts/glossary.dita', 'concepts/glossary.html']]),
    new Map([['topics/care.html', 'topics/care.dita'], ['concepts/glossary.html', 'concepts/glossary.dita']]),
  );
}

describe('TopicRouteTable', () => {
  it('gives the route of a known topic', () => {
    expect(flowersTable().routeHrefForLogicalPath('topics/care.dita')).toBe('topics/care.html');
    expect(flowersTable().routeHrefForLogicalPath('topics/missing.dita')).toBeNull();
  });

  it('gives the topic of a known route', () => {
    expect(flowersTable().logicalPathForRouteHref('topics/care.html#x')).toBe('topics/care.dita');
  });

  it('resolves a relative link from the current topic and keeps the fragment in HTML id form', () => {
    expect(flowersTable().resolveLink('../concepts/glossary.dita#g/p1', 'topics/care.dita'))
      .toBe('/wh/concepts/glossary.html#g__p1');
  });

  it('leaves external, absolute, and fragment links to the caller', () => {
    const table = flowersTable();
    expect(table.resolveLink('https://example.com', 'topics/care.dita')).toBeNull();
    expect(table.resolveLink('/abs', 'topics/care.dita')).toBeNull();
    expect(table.resolveLink('#x', 'topics/care.dita')).toBeNull();
    expect(table.resolveLink('../images/a.png', 'topics/care.dita')).toBeNull();
  });

  it('gives the same lookups after a JSON round trip', () => {
    const copy = TopicRouteTable.fromJSON(JSON.parse(JSON.stringify(flowersTable())));
    expect(copy.routeHrefForLogicalPath('concepts/glossary.dita')).toBe('concepts/glossary.html');
    expect(copy.resolveLink('glossary.dita', 'concepts/a.dita')).toBe('/wh/concepts/glossary.html');
  });
});

describe('PublicationRoute', () => {
  it('builds the base path and the topic path', () => {
    expect(PublicationRoute.basePath).toBe('/wh');
    expect(PublicationRoute.topicPathFromRouteHref('topics/care.html')).toBe('/wh/topics/care.html');
    expect(PublicationRoute.directoryPathForRepoTopic('', 'topics/care.dita')).toBe('/wh/topics');
    expect(PublicationRoute.directoryPathForRepoTopic('docs', 'docs/topics/care.dita')).toBe('/wh/topics');
  });

  it('resolves a DITA href against the directory of the topic', () => {
    expect(PublicationRoute.forDitaHref('other.dita#t/e', '/wh/topics')).toBe('/wh/topics/other.html#t__e');
    expect(PublicationRoute.forDitaHref('javascript:alert(1)', '/wh/topics')).toBeNull();
    expect(PublicationRoute.forDitaHref('picture.png', '/wh/topics')).toBe('picture.png');
  });
});

describe('UriPath', () => {
  it('decodes a percent-encoded component and keeps a malformed one', () => {
    expect(UriPath.decodeComponent('a%20b')).toBe('a b');
    expect(UriPath.decodeComponent('a%E0%A4%A')).toBe('a%E0%A4%A');
  });
});
