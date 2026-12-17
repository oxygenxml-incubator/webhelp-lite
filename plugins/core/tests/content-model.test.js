/**
 * The blocks that the walk marks as following phrasing content
 * (`dita-after-text`).
 */

import { followsPhrasing } from '../src/content-model.js';

/**
 * @param {string} tag Element name.
 * @param {string} ditaClass The `@class` of the element.
 * @param {Record<string, string>} [attrs] Other attributes.
 * @returns {import('../src/topic-tree.js').ElementNode}
 */
function element(tag, ditaClass, attrs = {}) {
  return { kind: 'element', tag, attrs: { class: ditaClass, ...attrs }, children: [] };
}

/**
 * @param {string} value Text.
 * @returns {import('../src/topic-tree.js').TextNode}
 */
function text(value) {
  return { kind: 'text', value };
}

/** Every element renders something. */
const RENDERS_SOMETHING = () => false;

const LIST = element('ul', '- topic/ul ');
const NOTE = element('note', '- topic/note ');
const PARAGRAPH = element('p', '- topic/p ');

describe('blocks after phrasing content', () => {
  it('marks a list after the text of a paragraph', () => {
    expect(followsPhrasing([text('Allowed values:'), text('\n  '), LIST], 2, RENDERS_SOMETHING)).toBe(true);
  });

  it('marks a note after an inline phrase', () => {
    expect(followsPhrasing([text('See '), element('xref', '- topic/xref '), NOTE], 2, RENDERS_SOMETHING)).toBe(true);
  });

  it('looks past the elements that render nothing', () => {
    const indexterm = element('indexterm', '- topic/indexterm ');
    const marker = element('ditaval-startprop', '+ topic/foreign ditaot-d/ditaval-startprop ');
    const hidden = new Set([indexterm, marker]);
    expect(followsPhrasing([text('Text'), indexterm, marker, LIST], 3, (node) => hidden.has(node))).toBe(true);
  });

  it('does not mark a block after another block or at the start of its box', () => {
    expect(followsPhrasing([PARAGRAPH, text('\n'), LIST], 2, RENDERS_SOMETHING)).toBe(false);
    expect(followsPhrasing([text('\n'), NOTE], 1, RENDERS_SOMETHING)).toBe(false);
  });

  it('does not mark a block after a title or a break image', () => {
    expect(followsPhrasing([element('title', '- topic/title '), LIST], 1, RENDERS_SOMETHING)).toBe(false);
    expect(followsPhrasing([element('image', '- topic/image ', { placement: 'break' }), LIST], 1, RENDERS_SOMETHING)).toBe(false);
  });

  it('does not mark an inline element', () => {
    expect(followsPhrasing([text('Text'), element('b', '+ topic/ph hi-d/b ')], 1, RENDERS_SOMETHING)).toBe(false);
  });
});
