/**
 * The keyboard of a table of contents: the WAI-ARIA tree pattern.
 *
 * The tree is one tab stop, and the reader moves inside it with the arrow keys.
 * Reaching a topic on a long publication otherwise costs one `Tab` per entry.
 *
 * The caller renders the tree markup itself (the roles, the row ids, and the
 * disclosure state come from its own model) and hands the control to its rows
 * through {@link TocTreeProvider}. Each level of rows owns the disclosure state
 * of its own branches, so a level publishes how to open and close them
 * (`registerLevel`), and reads back which entry carries the tab stop.
 *
 * The rendered tree is the model of the key handler: no single React value
 * knows which rows are on screen, and the DOM has them in the order the reader
 * sees. {@link resolveTocTreeKey} reads no DOM and holds no state, so the key
 * bindings are testable without a rendered tree.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/** Attribute that carries the TOC item id of one entry. */
export const TOC_ITEM_ID_ATTRIBUTE = 'data-wh-toc-item';

const ITEM_SELECTOR = '[role="treeitem"]';

/**
 * @typedef {object} TocLevelApi
 * @property {(itemId: string, expanded: boolean) => void} setExpanded Open or
 *   close one branch of the level.
 * @property {() => void} expandAll Open every branch of the level (`*`).
 */

/**
 * @typedef {object} TocTreeControl
 * @property {string|null} activeItemId TOC item id of the entry that carries
 *   the tab stop.
 * @property {(itemId: string, item?: Element) => void} setActiveItem Move the
 *   tab stop. A caller that knows the row element passes it.
 * @property {(itemIds: string[], api: TocLevelApi) => () => void} registerLevel
 *   Publish the entries of one level. Returns the function that withdraws them.
 */

/**
 * @typedef {object} TocKeyPress
 * @property {string} key Value of `KeyboardEvent.key`.
 * @property {boolean} [altKey] True while Alt is held.
 * @property {boolean} [ctrlKey] True while Control is held.
 * @property {boolean} [metaKey] True while Meta (Command) is held.
 */

/**
 * @typedef {object} TocTreeItemState
 * @property {boolean} isBranch True when the entry discloses children.
 * @property {boolean} expanded True while the branch shows its children.
 * @property {boolean} hasHref True when the entry navigates somewhere.
 */

/**
 * @typedef {'none'|'moveNext'|'movePrevious'|'moveFirst'|'moveLast'|'moveToFirstChild'|'moveToParent'|'expand'|'collapse'|'expandSiblings'|'activate'} TocKeyAction
 */

/** @type {import('react').Context<TocTreeControl|null>} */
const TocTreeContext = createContext(null);

export const TocTreeProvider = TocTreeContext.Provider;

/**
 * Read the keyboard control of the enclosing tree.
 *
 * @returns {TocTreeControl|null} The control, or `null` with no tree above the
 *   rows. Then every entry keeps its own tab stop.
 */
export function useTocTreeControl() {
  return useContext(TocTreeContext);
}

/**
 * What each key asks for in the tree. A table, so the map reads as the shortcut
 * list of the rail. The entries are typed apart from the `Map`, because
 * TypeScript infers the type of a `Map` from its first entry.
 *
 * @type {Array<[string, (item: TocTreeItemState) => TocKeyAction]>}
 */
const TREE_KEY_ENTRIES = [
  ['ArrowDown', () => 'moveNext'],
  ['ArrowUp', () => 'movePrevious'],
  ['Home', () => 'moveFirst'],
  ['End', () => 'moveLast'],
  // Right arrow: open a closed branch, then step into it.
  ['ArrowRight', (item) => (item.isBranch ? (item.expanded ? 'moveToFirstChild' : 'expand') : 'none')],
  // Left arrow: close an open branch, otherwise step out to the parent.
  ['ArrowLeft', (item) => (item.isBranch && item.expanded ? 'collapse' : 'moveToParent')],
  // A branch that is also a topic: Enter reads the topic, Space discloses the branch.
  ['Enter', (item) => (item.hasHref ? 'activate' : disclosureAction(item))],
  [' ', (item) => (item.isBranch ? disclosureAction(item) : (item.hasHref ? 'activate' : 'none'))],
  ['*', () => 'expandSiblings'],
];

const TREE_KEYS = new Map(TREE_KEY_ENTRIES);

/**
 * The action one key press asks for while a tree entry has focus. A key press
 * with a modifier belongs to a shortcut of the application.
 *
 * @param {TocKeyPress} press The key press.
 * @param {TocTreeItemState} item State of the focused entry.
 * @returns {TocKeyAction} The action, or `none`.
 */
export function resolveTocTreeKey(press, item) {
  if (press.altKey || press.ctrlKey || press.metaKey) return 'none';
  return TREE_KEYS.get(press.key)?.(item) ?? 'none';
}

/**
 * Every entry a reader can reach, in the order the tree shows them. The walk
 * skips a hidden branch, and does not walk into a row: a long publication
 * renders thousands of rows, and this runs on every key press.
 *
 * @param {Element|null} tree The element with `role="tree"`.
 * @returns {Element[]} The visible entries, top to bottom.
 */
export function visibleTreeItems(tree) {
  const items = [];
  const collect = (node) => {
    for (const child of node.children) {
      if (child.hasAttribute('hidden')) continue;
      if (child.matches(ITEM_SELECTOR)) items.push(child);
      else collect(child);
    }
  };
  if (tree) collect(tree);
  return items;
}

/**
 * Whether the reader can still reach one entry: nothing between it and the
 * tree hides it. The walk costs the depth of the tree, not the number of rows.
 *
 * @param {Element|null} item An entry, or `null`.
 * @param {Element|null} tree The element with `role="tree"`.
 * @returns {boolean} True when the reader can reach the entry.
 */
export function isReachableTreeItem(item, tree) {
  if (!item || !tree) return false;
  for (let node = item; node; node = node.parentElement) {
    if (node === tree) return true;
    if (node.hasAttribute('hidden')) return false;
  }
  return false;
}

/**
 * Wire the keyboard of one tree.
 *
 * @returns {{
 *   setTreeElement: (node: Element|null) => void,
 *   handleTreeKeyDown: (event: import('react').KeyboardEvent) => void,
 *   treeControl: TocTreeControl,
 * }} The ref callback of the tree element, its key handler, and the control
 *   the rows read.
 */
export function useTocTreeKeyboard() {
  const treeRef = useRef(null);
  const levelApis = useRef(new Map());
  // The row that carries the tab stop, so the check after a render costs the
  // depth of the tree instead of a walk over every row.
  const activeItemElementRef = useRef(null);
  const [activeItemId, setActiveItemId] = useState(null);

  const setTreeElement = useCallback((node) => {
    treeRef.current = node;
  }, []);

  const setActiveItem = useCallback((itemId, item = null) => {
    if (item) activeItemElementRef.current = item;
    setActiveItemId(itemId);
  }, []);

  const registerLevel = useCallback((itemIds, levelApi) => {
    const registry = levelApis.current;
    itemIds.forEach((itemId) => registry.set(itemId, levelApi));
    // A level that re-registers before the old registration is withdrawn keeps
    // the newer entry.
    return () => itemIds.forEach((itemId) => {
      if (registry.get(itemId) === levelApi) registry.delete(itemId);
    });
  }, []);

  // The tree keeps exactly one tab stop, on an entry the reader can reach: a
  // collapsed branch can hide the entry that held it, and then `Tab` would skip
  // the tree. The check reads the rendered tree, and the disclosure state of a
  // level lives in the component of that level, so it runs after every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- no list on purpose, see above
  useEffect(() => {
    const tree = treeRef.current;
    const held = activeItemElementRef.current;
    if (tree && activeItemId && held && itemIdOf(held) === activeItemId && isReachableTreeItem(held, tree)) return;
    const chosen = chooseActiveItem(tree, activeItemId);
    activeItemElementRef.current = chosen.item;
    if (chosen.itemId !== activeItemId) setActiveItemId(chosen.itemId);
  });

  const handleTreeKeyDown = useCallback((event) => {
    const tree = treeRef.current;
    const item = event.target instanceof Element ? event.target.closest(ITEM_SELECTOR) : null;
    if (!tree || !item || !tree.contains(item)) return;
    const expanded = item.getAttribute('aria-expanded');
    const action = resolveTocTreeKey(event, { isBranch: expanded !== null, expanded: expanded === 'true', hasHref: item.hasAttribute('href') });
    if (action === 'none') return;
    event.preventDefault();
    runAction(action, { tree, item, levelApis: levelApis.current, setActiveItem });
  }, [setActiveItem]);

  const treeControl = useMemo(() => ({ activeItemId, setActiveItem, registerLevel }), [activeItemId, registerLevel, setActiveItem]);
  return { setTreeElement, handleTreeKeyDown, treeControl };
}

/**
 * Which way a disclosure key press moves the branch.
 *
 * @param {TocTreeItemState} item State of the focused entry.
 * @returns {TocKeyAction} `expand`, `collapse`, or `none`.
 */
function disclosureAction(item) {
  if (!item.isBranch) return 'none';
  return item.expanded ? 'collapse' : 'expand';
}

/**
 * TOC item id of one entry.
 *
 * @param {Element|null} item An entry.
 * @returns {string|null} The id, or `null`.
 */
function itemIdOf(item) {
  return item?.getAttribute(TOC_ITEM_ID_ATTRIBUTE) ?? null;
}

/**
 * The row that carries the tab stop after the tree changed: the row that held
 * it when the reader can still reach it, then the topic on screen, then the
 * first row.
 *
 * @param {Element|null} tree The element with `role="tree"`.
 * @param {string|null} activeItemId Row that carries the tab stop today.
 * @returns {{itemId: string|null, item: Element|null}} The row and its id.
 */
function chooseActiveItem(tree, activeItemId) {
  if (!tree) return { itemId: activeItemId, item: null };
  const items = visibleTreeItems(tree);
  const chosen = items.find((item) => activeItemId && itemIdOf(item) === activeItemId)
    || items.find((item) => item.getAttribute('aria-current') === 'page') || items[0];
  return { itemId: itemIdOf(chosen ?? null), item: chosen ?? null };
}

/**
 * Carry out one key action.
 *
 * @param {TocKeyAction} action The action.
 * @param {{tree: Element, item: Element, levelApis: Map<string, TocLevelApi>,
 *   setActiveItem: (itemId: string|null, item?: Element) => void}} context What the action works on.
 * @returns {void}
 */
function runAction(action, { tree, item, levelApis, setActiveItem }) {
  const items = visibleTreeItems(tree);
  const index = items.indexOf(item);
  const itemId = itemIdOf(item);
  // The tree does not wrap around: a reader who holds `ArrowDown` stops at the end.
  const focusAt = (position) => focus(items[Math.min(Math.max(position, 0), items.length - 1)]);
  const focus = (target) => {
    if (!(target instanceof HTMLElement)) return;
    setActiveItem(itemIdOf(target), target);
    target.focus();
    // jsdom has no `scrollIntoView`.
    if (typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: 'nearest' });
  };
  const setExpanded = (expanded) => {
    levelApis.get(itemId)?.setExpanded(itemId, expanded);
    setActiveItem(itemId, item);
  };
  switch (action) {
    case 'moveNext': return focusAt(index + 1);
    case 'movePrevious': return focusAt(index - 1);
    case 'moveFirst': return focusAt(0);
    case 'moveLast': return focusAt(items.length - 1);
    // The first visible entry inside the row of this one.
    case 'moveToFirstChild': return focus(items.find((candidate) => candidate !== item && item.parentElement?.contains(candidate)));
    case 'moveToParent': return focus(parentTreeItem(item, tree));
    case 'expand': return setExpanded(true);
    case 'collapse': return setExpanded(false);
    case 'expandSiblings': return levelApis.get(itemId)?.expandAll();
    // Dispatch the click, so an entry with no navigation of its own works too.
    case 'activate': return item instanceof HTMLElement ? item.click() : undefined;
    default: return undefined;
  }
}

/**
 * Entry of the branch that holds this one. The walk reads the rendered lists,
 * so the parent it finds is the parent the reader sees.
 *
 * @param {Element} item An entry.
 * @param {Element} tree The element with `role="tree"`.
 * @returns {Element|null} The parent entry, or `null` at the top level.
 */
function parentTreeItem(item, tree) {
  const group = item.parentElement?.closest('[role="group"]');
  if (!group || !tree.contains(group)) return null;
  return [...(group.parentElement?.children || [])].find((child) => child.getAttribute('role') === 'treeitem') ?? null;
}
