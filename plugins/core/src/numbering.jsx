/**
 * The document-order numbers of the figures, the tables, and the footnotes of
 * one rendered page.
 *
 * WebHelp writes `Figure N.` before a figure caption, `Table N.` before a
 * table caption, and the number of a footnote in its callout. This is a
 * WebHelp presentation rule, not a DITA rule.
 *
 * The numbers come from the topic trees, not from the order in which React
 * renders: an insertion before a figure moves the number of that figure, and
 * React does not render a memoized sibling again because its number moved. So
 * the {@link DocumentNumberingPlan} counts the items of every numbering group
 * in document order, and a caption subscribes to its own number.
 *
 * A topic tree node identifies a numbered item. A topic that pulls the same
 * content reference twice renders two figures from one source location. They
 * are two nodes, so they are two items. The walk memoizes an element on its
 * node too, so the identity is stable while the content does not change.
 */

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useReducer, useRef } from 'react';

/**
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 * @typedef {import('./topic-tree.js').ElementNode} ElementNode
 * @typedef {import('./types.js').NumberedKind} NumberedKind
 * @typedef {import('./types.js').NumberingGroupKey} NumberingGroupKey
 * @typedef {import('./types.js').NumberedItemIdentity} NumberedItemIdentity
 * @typedef {Record<NumberedKind, NumberedItemIdentity[]>} NumberedItems
 * @typedef {Record<NumberedKind, Map<NumberedItemIdentity, number>>} GroupNumbers
 */

/** @type {readonly NumberedKind[]} */
const NUMBERED_KINDS = Object.freeze(['fig', 'table', 'fn']);

/** The key of the numbering group of a page with one topic. */
const DEFAULT_GROUP_KEY = 'default-numbering-group';

/**
 * The kind that a node is numbered as. The plan and the walk both ask this
 * function, so they agree on which elements are numbered.
 *
 * A `<fig>`, `<table>`, or `<simpletable>` is numbered only with a direct
 * `<title>` child: with no title there is no caption. A `<fn>` is always
 * numbered, because its callout is the number.
 *
 * @param {TopicNode} node Topic tree node.
 * @returns {NumberedKind|null} The kind, or null when the node is not numbered.
 */
export function numberedKindOf(node) {
  if (node?.kind !== 'element') return null;
  const name = localNameOf(node);
  if (name === 'fn') return 'fn';
  const hasTitle = () => (node.children || []).some((child) => child?.kind === 'element' && localNameOf(child) === 'title');
  if (name === 'fig') return hasTitle() ? 'fig' : null;
  if (name === 'table' || name === 'simpletable') return hasTitle() ? 'table' : null;
  return null;
}

/**
 * The numbers of one rendered page. A host that renders several topics on one
 * page gives one numbering group for each topic, in document order.
 */
export class DocumentNumberingPlan {
  /** @type {NumberingGroupKey[]} The group keys in document order. */
  #order = [];

  /** @type {Map<NumberingGroupKey, { nodes: TopicNode[]|null, items: NumberedItems }>} */
  #groups = new Map();

  /** @type {Map<NumberingGroupKey, GroupNumbers>} */
  #numbers = new Map();

  /** @type {Record<NumberedKind, number>} The highest number of each kind. */
  #maxByKind = { fig: 0, table: 0, fn: 0 };

  /** @type {Record<NumberedKind, Map<NumberedItemIdentity, number>>} See {@link numberFor}. */
  #overflow = emptyNumbers();

  /** @type {Set<() => void>} */
  #listeners = new Set();

  /**
   * Set the groups of the page in document order. The keys are compared by
   * identity, so a topic that the map publishes twice is two groups.
   *
   * @param {NumberingGroupKey[]} groupKeys The group keys in document order.
   * @returns {void}
   */
  setGroupOrder(groupKeys) {
    if (groupKeys.length === this.#order.length && groupKeys.every((key, index) => key === this.#order[index])) return;
    this.#order = [...groupKeys];
    for (const key of this.#groups.keys()) {
      if (!groupKeys.includes(key)) this.#groups.delete(key);
    }
    this.#recompute();
  }

  /**
   * Record the numbered items of the nodes of one group. The same node array
   * again (React renders a group for many reasons) changes nothing.
   *
   * @param {NumberingGroupKey} groupKey The group key.
   * @param {TopicNode[]|null} nodes The topic tree nodes of the group.
   * @returns {void}
   */
  setGroupNodes(groupKey, nodes) {
    const group = this.#groups.get(groupKey);
    if (group && group.nodes === nodes) return;
    /** @type {NumberedItems} */
    const items = { fig: [], table: [], fn: [] };
    collectItems(nodes, items);
    this.#groups.set(groupKey, { nodes, items });
    this.#recompute();
  }

  /**
   * Record the nodes of a group only when the group has none yet, so the first
   * render numbers in document order and a later update is not overwritten.
   *
   * @param {NumberingGroupKey} groupKey The group key.
   * @param {TopicNode[]|null} nodes The topic tree nodes of the group.
   * @returns {void}
   */
  seedGroupNodes(groupKey, nodes) {
    if (!this.#groups.has(groupKey)) this.setGroupNodes(groupKey, nodes);
  }

  /**
   * The number that a caption renders.
   *
   * An item of a topic tree is in the plan. An item that the plan does not know
   * (a caption that renders outside a topic tree, for example in a component
   * test) gets an overflow number after every number of its kind.
   * The overflow number is kept for the identity, so a caption that mounts
   * again gets the same number.
   *
   * @param {NumberingGroupKey} groupKey The group of the caption.
   * @param {NumberedKind} kind The kind.
   * @param {NumberedItemIdentity} identity The topic tree node of the item, or
   *   another value that is stable while the caption renders.
   * @returns {number} The number.
   */
  numberFor(groupKey, kind, identity) {
    const known = this.#numbers.get(groupKey)?.[kind].get(identity);
    if (known !== undefined) return known;
    const overflow = this.#overflow[kind];
    if (!overflow.has(identity)) overflow.set(identity, this.#maxByKind[kind] + overflow.size + 1);
    return /** @type {number} */ (overflow.get(identity));
  }

  /**
   * @param {() => void} listener Called after a recount that moved a number.
   * @returns {() => void} The unsubscribe function.
   */
  subscribe = (listener) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /**
   * Count every group in document order, and tell the subscribers when a number moved.
   *
   * @returns {void}
   */
  #recompute() {
    /** @type {Record<NumberedKind, number>} */
    const counters = { fig: 0, table: 0, fn: 0 };
    /** @type {Map<NumberingGroupKey, GroupNumbers>} */
    const next = new Map();
    for (const groupKey of this.#order) {
      const items = this.#groups.get(groupKey)?.items;
      const groupNumbers = emptyNumbers();
      for (const kind of NUMBERED_KINDS) {
        for (const identity of items?.[kind] || []) groupNumbers[kind].set(identity, ++counters[kind]);
      }
      next.set(groupKey, groupNumbers);
    }
    const changed = !sameNumbers(this.#numbers, next);
    this.#numbers = next;
    this.#maxByKind = counters;
    if (!changed) return;
    // The overflow numbers come after the counts, so they are all out of date.
    this.#overflow = emptyNumbers();
    for (const listener of [...this.#listeners]) listener();
  }
}

/** @type {import('react').Context<DocumentNumberingPlan|null>} The numbering plan of the page. */
export const DocumentNumberingContext = createContext(null);

/** @type {import('react').Context<NumberingGroupKey>} The numbering group of the subtree. */
export const NumberingGroupContext = createContext(/** @type {NumberingGroupKey} */ (DEFAULT_GROUP_KEY));

/**
 * Give one numbering plan to a rendered page. The value of the context never
 * changes, so a render costs nothing.
 *
 * @param {{
 *   children?: import('react').ReactNode,
 *   groups?: Array<{ key: NumberingGroupKey, nodes: TopicNode[]|null }>|null,
 * }} props The page, and its numbering groups in document order with the nodes
 *   of the first render. With no groups, the page has the default group.
 * @returns {import('react').ReactElement} The page in the provider.
 */
export function DocumentNumberingScope({ children, groups = null }) {
  const plan = useMemo(() => new DocumentNumberingPlan(), []);
  // During the render, not in an effect: the groups must be in order, with
  // their content, before the first caption reads its number.
  plan.setGroupOrder(groups ? groups.map((group) => group.key) : [DEFAULT_GROUP_KEY]);
  for (const group of groups || []) plan.seedGroupNodes(group.key, group.nodes);
  return <DocumentNumberingContext.Provider value={plan}>{children}</DocumentNumberingContext.Provider>;
}

/**
 * The number that a caption renders, or null when the element is not numbered.
 * The caption renders again when, and only when, its number moves: the
 * subscription crosses `React.memo`, the node trees do not.
 *
 * @param {NumberedKind} kind The kind.
 * @param {NumberedItemIdentity|null|undefined} identityOrNull The topic tree
 *   node of the element, which the walk gives to each numbered element. With no
 *   node, the React identity of the caption is the identity.
 * @param {boolean} [numbered] False for a figure or a table with no title,
 *   which takes no number.
 * @returns {number|null} The number.
 */
export function useDocumentNumber(kind, identityOrNull, numbered = true) {
  const plan = useContext(DocumentNumberingContext);
  const groupKey = useContext(NumberingGroupContext);
  const fallbackIdentity = useId();
  const identity = identityOrNull || fallbackIdentity;
  const readNumber = () => (plan && numbered ? plan.numberFor(groupKey, kind, identity) : null);
  // Read during the render: a written report renders with `react-dom/server`
  // and runs no effect.
  const number = readNumber();

  const rendered = useRef({ number, readNumber });
  rendered.current = { number, readNumber };
  const [, forceRender] = useReducer((count) => count + 1, 0);
  // Compare with the number that this caption rendered, not with a copy of
  // the answer of the plan: the plan can move a number that it never rendered.
  const checkForChange = useCallback(() => {
    if (rendered.current.readNumber() !== rendered.current.number) forceRender();
  }, [forceRender]);

  useEffect(() => (plan ? plan.subscribe(checkForChange) : undefined), [plan, checkForChange]);
  // After each commit: a host reports the nodes of a group in a layout effect,
  // after this caption read its number and before the subscription exists.
  useEffect(checkForChange);
  return number;
}

/**
 * @param {TopicNode[]|null|undefined} nodes Nodes, in document order.
 * @param {NumberedItems} items The items found so far. The function changes them.
 * @returns {void}
 */
function collectItems(nodes, items) {
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (node?.kind !== 'element') continue;
    const kind = numberedKindOf(node);
    if (kind) items[kind].push(node);
    collectItems(node.children, items);
  }
}

/**
 * @param {ElementNode} node Element node.
 * @returns {string} The element name with no namespace prefix.
 */
function localNameOf(node) {
  const tag = typeof node.tag === 'string' ? node.tag : '';
  return tag.slice(tag.lastIndexOf(':') + 1);
}

/** @returns {GroupNumbers} An empty number map of each kind. */
function emptyNumbers() {
  return { fig: new Map(), table: new Map(), fn: new Map() };
}

/**
 * @param {Map<NumberingGroupKey, GroupNumbers>} left The numbers before.
 * @param {Map<NumberingGroupKey, GroupNumbers>} right The numbers after.
 * @returns {boolean} True when both hold the same number for each item.
 */
function sameNumbers(left, right) {
  if (left.size !== right.size) return false;
  for (const [groupKey, after] of right) {
    const before = left.get(groupKey);
    if (!before || !NUMBERED_KINDS.every((kind) => sameMap(before[kind], after[kind]))) return false;
  }
  return true;
}

/**
 * @param {Map<NumberedItemIdentity, number>} left The numbers of one kind before.
 * @param {Map<NumberedItemIdentity, number>} right The numbers of the same kind after.
 * @returns {boolean} True when both hold the same number for each item.
 */
function sameMap(left, right) {
  return left.size === right.size && [...right].every(([identity, number]) => left.get(identity) === number);
}
