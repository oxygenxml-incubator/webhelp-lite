/**
 * The HTML content model of the rendered elements: which elements render as
 * a block, which render inline, and which render into an HTML element that
 * holds elements only.
 *
 * DITA lets `<p>` hold blocks: lists, figures, notes, code blocks, and more.
 * HTML `<p>` holds phrasing content only, and a parser that reads the markup
 * again closes the paragraph at the first block. The `html5` transtype writes
 * such a paragraph as `<div class="p">` and every other one as `<p class="p">`.
 *
 * Elements are matched by `@class` token, so a specialization of a block is a
 * block.
 */

import React from 'react';

import { topicNodeOf } from './children.js';
import { DitaClass } from './dita.js';

/**
 * @typedef {import('./topic-tree.js').ElementNode} ElementNode
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 */

/**
 * Class tokens of the elements that render as an HTML block. The
 * specializations follow: `hazardstatement` is a note, `syntaxdiagram` a fig,
 * `equation-block` and `imagemap` a div, `video` and `audio` an object.
 * `mathml` and `svg-container` render a `<div>`.
 */
const BLOCK_TOKENS = [
  'topic/p', 'topic/pre', 'topic/note', 'topic/fig', 'topic/figgroup', 'topic/dl', 'topic/sl',
  'topic/ol', 'topic/ul', 'topic/lines', 'topic/lq', 'topic/table', 'topic/simpletable',
  'topic/div', 'topic/object', 'topic/itemgroup', 'topic/draft-comment',
  'mathml-d/mathml', 'svg-d/svg-container',
];

/**
 * Class tokens of the elements that render inline, with their specializations:
 * `codeph` and `uicontrol` are a ph, `xmlelement` a keyword, `abbreviated-form`
 * a term. An image is inline unless its `@placement` is `break`.
 */
const PHRASING_TOKENS = [
  'topic/ph', 'topic/keyword', 'topic/term', 'topic/xref', 'topic/cite', 'topic/q', 'topic/tm',
  'topic/boolean', 'topic/state', 'topic/text', 'topic/fn', 'topic/image',
];

/**
 * The class tokens of the elements that render into an HTML element that
 * holds elements only: `<table>`, `<thead>`, `<tbody>`, or `<tr>`. An author
 * indents one `<row>` for each line, and a whitespace text node in such an
 * HTML element is a DOM nesting error. `topic/tgroup` renders a fragment, so
 * its children land directly in the `<table>`. The specialized tables carry
 * the base tokens ([`<table>`](https://dita-lang.org/2.0/dita/langRef/base/table),
 * [`<simpletable>`](https://dita-lang.org/2.0/dita/langRef/base/simpletable)).
 */
const ELEMENT_ONLY_TOKENS = [
  'topic/table', 'topic/tgroup', 'topic/thead', 'topic/tbody', 'topic/row',
  'topic/simpletable', 'topic/sthead', 'topic/strow',
];

/** The containers that accept no `<span>` as a direct child: the element-only ones and the lists. */
const NO_PHRASING_TOKENS = [
  ...ELEMENT_ONLY_TOKENS,
  'topic/ul', 'topic/ol', 'topic/sl', 'topic/dl', 'topic/dlentry', 'topic/dlhead',
];

/** @type {WeakMap<string[], WeakMap<DitaClass, boolean>>} The answer of each token list for each class. */
const ANSWERS_BY_TOKENS = new WeakMap();

/**
 * Whether the rendered children of a DITA paragraph hold a block.
 *
 * @param {import('react').ReactNode} children Rendered children of the paragraph.
 * @returns {boolean} True when the paragraph must render as `<div class="p">`.
 */
export function paragraphHoldsBlock(children) {
  return React.Children.toArray(children).some((child) => {
    const node = topicNodeOf(child);
    return node !== null && nodeHoldsBlock(node);
  });
}

/**
 * True when a node is a block that follows phrasing content among its
 * siblings: text, or an element that renders inline. CSS cannot see a text
 * node, so the walk marks such a block (`dita-after-text`): it then gets the
 * gap it gets after a paragraph, also when it is the first element of its box.
 *
 * @param {TopicNode[]} siblings Children of one element.
 * @param {number} index Position of the node in `siblings`.
 * @param {(node: ElementNode) => boolean} rendersNothing True for an element that renders nothing
 *   in the flow of its parent. The walk knows the components that decide it.
 * @returns {boolean}
 */
export function followsPhrasing(siblings, index, rendersNothing) {
  const node = siblings[index];
  if (node?.kind !== 'element' || !isBlockElement(node)) {
    return false;
  }
  for (let before = index - 1; before >= 0; before--) {
    const sibling = siblings[before];
    if (!isWhiteSpaceOrHidden(sibling, rendersNothing)) {
      return isPhrasing(sibling);
    }
  }
  return false;
}

/**
 * @param {ElementNode} node Element node.
 * @returns {boolean} True when the element renders into an HTML element that holds elements only.
 */
export function holdsElementsOnly(node) {
  return hasAnyToken(node, ELEMENT_ONLY_TOKENS);
}

/**
 * @param {ElementNode} node Element node.
 * @returns {boolean} True when the element renders into an HTML container that
 *   accepts no phrasing content as a direct child: a table part or a list.
 */
export function holdsNoPhrasing(node) {
  return hasAnyToken(node, NO_PHRASING_TOKENS);
}

/**
 * Drop the whitespace-only text nodes. Text with content stays, so the author
 * sees a mistake. No verbatim element renders into a table part, so
 * `xml:space="preserve"` needs no exception. With nothing to drop, the input
 * array returns, so an unchanged subtree keeps its identity.
 *
 * @param {TopicNode[]} nodes The children of the element.
 * @returns {TopicNode[]} The children with no whitespace text.
 */
export function withoutWhitespaceText(nodes) {
  if (!Array.isArray(nodes)) return nodes;
  const kept = nodes.filter((node) => !(node?.kind === 'text' && /^\s*$/.test(String(node.value ?? ''))));
  return kept.length === nodes.length ? nodes : kept;
}

/**
 * @param {TopicNode} node A node.
 * @param {(node: ElementNode) => boolean} rendersNothing True for an element that renders nothing.
 * @returns {boolean} True for white space and for an element that renders nothing.
 */
function isWhiteSpaceOrHidden(node, rendersNothing) {
  if (node.kind === 'text') {
    return node.value.trim() === '';
  }
  return node.kind === 'element' && rendersNothing(node);
}

/**
 * @param {TopicNode} node A node that is not white space.
 * @returns {boolean} True for text or an inline element.
 */
function isPhrasing(node) {
  if (node.kind === 'text') {
    return true;
  }
  // An image with `@placement="break"` renders as a block (`RImage`).
  return node.kind === 'element' && hasAnyToken(node, PHRASING_TOKENS) && node.attrs?.placement !== 'break';
}

/**
 * @param {ElementNode} node Element node.
 * @returns {boolean} True when the element or a descendant renders as a block.
 */
function nodeHoldsBlock(node) {
  return isBlockElement(node)
    || (node.children || []).some((child) => child.kind === 'element' && nodeHoldsBlock(child));
}

/**
 * The walk asks for each element, so the answer is kept for each class.
 *
 * @param {ElementNode} node Element node.
 * @param {string[]} tokens Class tokens, one of the lists of this module.
 * @returns {boolean} True when the element or its specialization base has one of the tokens.
 */
function hasAnyToken(node, tokens) {
  const ditaClass = DitaClass.of(node);
  let answers = ANSWERS_BY_TOKENS.get(tokens);
  if (!answers) {
    answers = new WeakMap();
    ANSWERS_BY_TOKENS.set(tokens, answers);
  }
  let answer = answers.get(ditaClass);
  if (answer === undefined) {
    answer = tokens.some((token) => ditaClass.hasToken(token));
    answers.set(ditaClass, answer);
  }
  return answer;
}

/**
 * @param {ElementNode} node Element node.
 * @returns {boolean} True when the element renders as a block.
 */
function isBlockElement(node) {
  return hasAnyToken(node, BLOCK_TOKENS);
}
