import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ElementRegistry, RTitle, TopicDocumentArticle, TopicFrame, useDitaHeadingMeta } from '../src/index.js';
import { el, topic } from '../../../tests/util/topic-tree-builders.js';

function RTopic({ id, children }) {
  return createElement(TopicDocumentArticle, { id }, children);
}
function RBody({ children }) {
  return createElement('div', { className: 'body' }, children);
}
function RP({ id, children }) {
  return createElement('p', { id }, children);
}
function RNote({ type, children }) {
  return createElement('div', { className: `note ${type || ''}`.trim() }, children);
}

const registry = new ElementRegistry({ RTopic, RTitle, RBody, RP, RNote });

function render(nodes, props = {}) {
  return renderToStaticMarkup(createElement(TopicFrame, { nodes, elementRegistry: registry, ...props }));
}

describe('TopicFrame', () => {
  it('renders a topic tree with the components of the registry', () => {
    const html = render([topic('t1', 'Care', el('p', { id: 'p1' }, 'Water ', el('b', null, 'often'), '.'))]);
    expect(html).toBe(
      '<article id="t1" class="wh-topic-article" data-topic-depth="0">'
      + '<h1 class="wh-heading wh-heading-1" dir="auto">Care</h1>'
      + '<div class="body"><p id="t1__p1">Water often.</p></div></article>',
    );
  });

  it('tells the title of a root topic of the page from the title of a nested topic', () => {
    function MarkedTitle(props) {
      const { isRootTopicTitle } = useDitaHeadingMeta();
      return createElement(RTitle, props, props.children, isRootTopicTitle ? ' (page)' : '');
    }
    const nested = el('topic', { id: 't1' }, el('title', null, 'Care'), el('body', null), topic('t2', 'Water'));

    const html = render([nested], { elementRegistry: registry.withComponents({ RTitle: MarkedTitle }) });

    expect(html).toContain('>Care (page)</h1>');
    expect(html).toContain('>Water</h2>');
  });

  it('selects the component of a specialized element from its base class token', () => {
    const hazard = el('hazardstatement', { class: '- topic/note hazard-d/hazardstatement ', type: 'danger' }, 'Hot');
    expect(render([hazard])).toBe('<div class="note danger">Hot</div>');
  });

  it('prefers the component of the most specialized token', () => {
    function RHazardstatement({ children }) {
      return createElement('aside', null, children);
    }
    const hazard = el('hazardstatement', { class: '- topic/note hazard-d/hazardstatement ' }, 'Hot');
    const html = render([hazard], { elementRegistry: registry.withComponents({ RHazardstatement }) });
    expect(html).toBe('<aside>Hot</aside>');
  });

  it('uses the element name when no class token has a component', () => {
    const custom = el('p', { class: '- custom/thing ' }, 'x');
    expect(render([custom])).toBe('<p>x</p>');
  });

  it('renders the children of an element that the registry does not know', () => {
    expect(render([el('unknown', null, 'text')])).toBe('text');
    expect(renderToStaticMarkup(createElement(TopicFrame, { nodes: [el('p', null, 'a')] }))).toBe('a');
  });

  it('removes the whitespace text between the rows of a table', () => {
    function RSimpletable({ children }) {
      return createElement('table', null, createElement('tbody', null, children));
    }
    function RStrow({ children }) {
      return createElement('tr', null, children);
    }
    function RStentry({ children }) {
      return createElement('td', null, children);
    }
    const table = el('simpletable', null, '\n  ', el('strow', null, '\n    ', el('stentry', null, 'a'), '\n  '), '\n');
    const html = render([table], { elementRegistry: registry.withComponents({ RSimpletable, RStrow, RStentry }) });
    expect(html).toBe('<table><tbody><tr><td>a</td></tr></tbody></table>');
  });

  it('passes the trademark and link title values of the core XSLT as props', () => {
    const seen = [];
    function RTm(props) {
      seen.push(props);
      return null;
    }
    render([el('tm', { tmtype: 'reg', __tmFirstUse: 'true', __linkTitle: 'title' }, 'X')], {
      elementRegistry: registry.withComponents({ RTm }),
    });
    expect(seen[0]).toMatchObject({ tmtype: 'reg', tmFirstUse: true, linkTitle: 'title' });
    expect(seen[0]).not.toHaveProperty('__tmFirstUse');
  });
});
