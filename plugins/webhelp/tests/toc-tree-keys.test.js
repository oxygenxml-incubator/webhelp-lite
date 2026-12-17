/**
 * The key bindings of the side TOC, on their own: which action one key press
 * asks for in the tree.
 *
 * The bindings are a pure function of the key press and the state of the focused
 * entry, so they are covered here rather than through a rendered tree — see
 * `.agents/guides/coding-instructions.md` on pure-logic unit tests. What the
 * rendered tree does with an action is covered by `toc-parts-keyboard-ui.test.js`.
 */

import { resolveTocTreeKey } from '../src/parts/toc-keyboard.js';

const LEAF = { isBranch: false, expanded: false, hasHref: true };
const OPEN_BRANCH = { isBranch: true, expanded: true, hasHref: true };
const CLOSED_BRANCH = { isBranch: true, expanded: false, hasHref: true };
const LABEL_BRANCH = { isBranch: true, expanded: false, hasHref: false };

/**
 * @param {string} key Value of `KeyboardEvent.key`.
 * @param {import('../src/parts/toc-keyboard.js').TocTreeItemState} item State of the
 *   focused entry.
 * @returns {string} The action the binding asks for.
 */
function treeAction(key, item) {
  return resolveTocTreeKey({ key }, item);
}

describe('side TOC tree key bindings', () => {
  it('moves between entries with the arrow keys and to the ends with Home and End', () => {
    expect(treeAction('ArrowDown', LEAF)).toBe('moveNext');
    expect(treeAction('ArrowUp', LEAF)).toBe('movePrevious');
    expect(treeAction('Home', LEAF)).toBe('moveFirst');
    expect(treeAction('End', LEAF)).toBe('moveLast');
  });

  it('opens a closed branch with the right arrow, then steps into it', () => {
    expect(treeAction('ArrowRight', CLOSED_BRANCH)).toBe('expand');
    expect(treeAction('ArrowRight', OPEN_BRANCH)).toBe('moveToFirstChild');
    // A leaf has nothing to open and nothing to step into.
    expect(treeAction('ArrowRight', LEAF)).toBe('none');
  });

  it('closes an open branch with the left arrow, then steps out to the parent', () => {
    expect(treeAction('ArrowLeft', OPEN_BRANCH)).toBe('collapse');
    expect(treeAction('ArrowLeft', CLOSED_BRANCH)).toBe('moveToParent');
    expect(treeAction('ArrowLeft', LEAF)).toBe('moveToParent');
  });

  it('opens the entry with Enter, and the branch with Space', () => {
    expect(treeAction('Enter', LEAF)).toBe('activate');
    // A branch that is also a topic: Enter reads the topic, Space discloses the
    // branch. Both are one key press, and neither costs the other.
    expect(treeAction('Enter', OPEN_BRANCH)).toBe('activate');
    expect(treeAction(' ', OPEN_BRANCH)).toBe('collapse');
    expect(treeAction(' ', CLOSED_BRANCH)).toBe('expand');
    // A container that addresses no topic has only the branch to open.
    expect(treeAction('Enter', LABEL_BRANCH)).toBe('expand');
  });

  it('opens every branch of the level with the asterisk', () => {
    expect(treeAction('*', LEAF)).toBe('expandSiblings');
  });

  it('leaves a typed character and every shortcut to the browser', () => {
    expect(treeAction('/', LEAF)).toBe('none');
    expect(resolveTocTreeKey({ key: 'k', ctrlKey: true }, LEAF)).toBe('none');
    expect(resolveTocTreeKey({ key: 'k', metaKey: true }, LEAF)).toBe('none');
    expect(resolveTocTreeKey({ key: 'ArrowDown', altKey: true }, LEAF)).toBe('none');
    expect(treeAction('Shift', LEAF)).toBe('none');
    expect(treeAction('F5', LEAF)).toBe('none');
    expect(treeAction('Tab', LEAF)).toBe('none');
  });
});
