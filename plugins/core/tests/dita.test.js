import {
  DitaClass, TopicElementId, XmlNames, elementHtmlId, jsxPropName, resolveTopicDir,
} from '../src/dita.js';

describe('DitaClass', () => {
  it('reads the tokens of a structural class, most general first', () => {
    expect(DitaClass.parse('- topic/topic concept/concept ').tokens()).toEqual(['topic/topic', 'concept/concept']);
  });

  it('reads the tokens of a domain class without the + marker', () => {
    expect(DitaClass.parse('+ topic/ph hi-d/b ').tokens()).toEqual(['topic/ph', 'hi-d/b']);
  });

  it('gives the tokens most specialized first for component selection', () => {
    expect(DitaClass.parse('- topic/xref ut-d/coderef ').tokensMostSpecializedFirst()).toEqual(['ut-d/coderef', 'topic/xref']);
  });

  it('matches whole tokens only', () => {
    const ditaClass = DitaClass.parse('- topic/topic ');
    expect(ditaClass.hasToken('topic/topic')).toBe(true);
    expect(ditaClass.hasToken('topic/top')).toBe(false);
  });

  it('matches a base token of a specialization', () => {
    const glossentry = DitaClass.parse('- topic/topic concept/concept glossentry/glossentry ');
    expect(glossentry.hasToken('concept/concept')).toBe(true);
    expect(glossentry.isTopicRoot()).toBe(true);
  });

  it.each([[''], [null], [undefined], ['   ']])('gives an empty class for %p', (value) => {
    const ditaClass = DitaClass.parse(value);
    expect(ditaClass.tokens()).toEqual([]);
    expect(ditaClass.hasToken('topic/topic')).toBe(false);
  });

  it('interns one instance for each class value', () => {
    expect(DitaClass.parse('- topic/p ')).toBe(DitaClass.parse('- topic/p '));
  });

  it('reads the class of a topic tree element', () => {
    const node = { kind: 'element', tag: 'title', attrs: { class: '- topic/title ' }, children: [] };
    expect(DitaClass.of(node).hasToken('topic/title')).toBe(true);
    expect(DitaClass.of({ kind: 'element', tag: 'x', attrs: {}, children: [] })).toBe(DitaClass.EMPTY);
  });
});

describe('XmlNames', () => {
  const nsMap = { m: 'http://www.w3.org/1998/Math/MathML', svg: 'http://www.w3.org/2000/svg' };

  it('resolves the namespace of a tag from own properties only', () => {
    expect(XmlNames.namespacedName('svg:image', nsMap)).toEqual({ namespaceUri: nsMap.svg, localName: 'image', prefix: 'svg' });
    expect(XmlNames.namespacedName('constructor:x', {})).toEqual({ namespaceUri: '', localName: 'x', prefix: 'constructor' });
    expect(XmlNames.namespacedName('p', { default: 'urn:x' })).toEqual({ namespaceUri: 'urn:x', localName: 'p', prefix: '' });
  });
});

describe('jsxPropName', () => {
  it('converts an XML attribute name to a JSX prop name', () => {
    expect(jsxPropName('xml:lang')).toBe('xmlLang');
    expect(jsxPropName('class')).toBeNull();
    expect(jsxPropName('conref-attrname')).toBe('conrefAttrname');
    expect(jsxPropName('data:foo')).toBe('data_foo');
  });
});

describe('TopicElementId', () => {
  it('turns a DITA element fragment into the HTML id the renderer writes', () => {
    expect(TopicElementId.fromSpecFragment('#topic/element')).toBe('#topic__element');
    expect(TopicElementId.fromSpecFragment('#topic')).toBe('#topic');
    expect(TopicElementId.qualify('topic', 'element')).toBe('topic__element');
    expect(TopicElementId.qualify(null, 'element')).toBe('element');
  });

  it('qualifies the id of a non-topic element only', () => {
    const topicNode = { kind: 'element', tag: 'concept', attrs: { class: '- topic/topic concept/concept ', id: 'c' }, children: [] };
    const p = { kind: 'element', tag: 'p', attrs: { class: '- topic/p ', id: 'p1' }, children: [] };
    expect(elementHtmlId(topicNode, 'outer')).toBe('c');
    expect(elementHtmlId(p, 'c')).toBe('c__p1');
    expect(elementHtmlId({ ...p, attrs: { id: '' } }, 'c')).toBeNull();
    expect(elementHtmlId({ ...p, attrs: {} }, 'c')).toBeUndefined();
  });
});

describe('resolveTopicDir', () => {
  it('keeps the authored direction and reads a right-to-left language', () => {
    expect(resolveTopicDir('ltr', 'ar')).toBe('ltr');
    expect(resolveTopicDir(undefined, 'fa-IR')).toBe('rtl');
    expect(resolveTopicDir(undefined, 'en-US')).toBeUndefined();
    expect(resolveTopicDir(undefined, undefined)).toBeUndefined();
  });
});
