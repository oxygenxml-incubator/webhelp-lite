/**
 * `ResolvedTopicParser` turns a resolved DITA topic into the planned nodes the
 * renderer reads, with no DITA processing: an element stays an element, text
 * and CDATA become text, and a comment or a processing instruction is dropped.
 */

import { ResolvedTopicParser } from '../src/server/topic-markup.js';

const TOPIC = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<topic xmlns:ditaarch="http://dita.oasis-open.org/architecture/2005/" class="- topic/topic " id="t">',
  '<title class="- topic/title ">Use <tm class="- topic/tm " tmtype="reg" __tmFirstUse="true">Acme</tm> &amp; more</title>',
  '<body class="- topic/body "><!-- note --><?pi x?>',
  '<codeblock class="+ topic/pre pr-d/codeblock "><![CDATA[a < b]]></codeblock>',
  '<svg-container class="+ topic/foreign svg-d/svg-container "><svg xmlns="http://www.w3.org/2000/svg"/></svg-container>',
  '</body></topic>',
].join('');

describe('ResolvedTopicParser', () => {
  const [root] = ResolvedTopicParser.parse(TOPIC, 't.dita');

  it('keeps the elements, the attributes, and the text as the file has them', () => {
    expect(root).toMatchObject({ kind: 'element', tag: 'topic', attrs: { id: 't', class: '- topic/topic ' } });
    const [title, body] = root.children;
    expect(title.children).toEqual([
      { kind: 'text', value: 'Use ' },
      expect.objectContaining({ tag: 'tm', attrs: expect.objectContaining({ __tmFirstUse: 'true' }) }),
      { kind: 'text', value: ' & more' },
    ]);
    // The comment and the processing instruction are dropped; CDATA is text.
    expect(body.children.map((child) => child.tag)).toEqual(['codeblock', 'svg-container']);
    expect(body.children[0].children).toEqual([{ kind: 'text', value: 'a < b' }]);
  });

  it('gives each element the namespace declarations in scope', () => {
    const ditaarch = { ditaarch: 'http://dita.oasis-open.org/architecture/2005/' };
    expect({ ...root.namespaceMap }).toEqual(ditaarch);
    const svg = root.children[1].children[1].children[0];
    expect({ ...svg.namespaceMap }).toEqual({ ...ditaarch, default: 'http://www.w3.org/2000/svg' });
  });

  it('reads the title of the root topic', () => {
    expect(ResolvedTopicParser.title([root])).toBe('Use Acme & more');
    expect(ResolvedTopicParser.title([])).toBe('');
  });

  it('names the file when the XML is not well-formed', () => {
    expect(() => ResolvedTopicParser.parse('<topic><p></topic>', 'bad.dita')).toThrow('bad.dita is not well-formed XML');
  });
});
