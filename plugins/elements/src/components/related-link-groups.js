/**
 * The groups of the related links area, the group of one link, and the links
 * that a page does not show.
 *
 * [`<link>`](https://dita-lang.org/2.0/dita/langRef/base/link): "When
 * displayed, links are typically sorted based on their attributes, which define
 * the type or role of the link target in relation to the current topic." The
 * groups follow the `html5` output of DITA-OT: the hierarchy roles first, then
 * one group for each target type (`relconcepts`, `reltasks`, `relref`,
 * `relinfo`).
 *
 * The family navigation links have the role `parent`, `next`, or `previous`.
 * DITA-OT writes them from the map hierarchy. A page does not show them: the
 * breadcrumb and the pager show the same topics.
 */

import { DitaClass } from '@oxygenxml/webhelp-lite-core';

/**
 * @typedef {'children'|'parent'|'concepts'|'tasks'|'reference'|'information'} RelatedLinkGroupKey
 */

/**
 * The groups, in display order. The `next` and `previous` links of DITA-OT
 * are family navigation links, which a page does not show, so they have no
 * group.
 *
 * @type {ReadonlyArray<RelatedLinkGroupKey>}
 */
export const RELATED_LINK_GROUPS = Object.freeze([
  'children', 'parent', 'concepts', 'tasks', 'reference', 'information',
]);

/** @type {Readonly<Record<string, RelatedLinkGroupKey>>} */
const GROUP_BY_ROLE = Object.freeze({
  child: 'children',
  descendant: 'children',
  parent: 'parent',
  ancestor: 'parent',
});

/** @type {Readonly<Record<string, RelatedLinkGroupKey>>} */
const GROUP_BY_TYPE = Object.freeze({
  concept: 'concepts',
  task: 'tasks',
  reference: 'reference',
});

/** The `@role` values of the family navigation links. */
const FAMILY_NAVIGATION_ROLES = new Set(['parent', 'next', 'previous']);

/** @type {WeakMap<import('@oxygenxml/webhelp-lite-core/types').ElementNode, string[]>} The link roles of each element. */
const LINK_ROLES = new WeakMap();

/**
 * The group of one link. The [`@role`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes)
 * wins over the `@type` of the target.
 *
 * @param {{ role?: string, type?: string }|undefined} attrs Link attributes.
 * @returns {RelatedLinkGroupKey} The group.
 */
export function relatedLinkGroupOf(attrs) {
  const role = String(attrs?.role ?? '').trim().toLowerCase();
  const type = String(attrs?.type ?? '').trim().toLowerCase();
  return GROUP_BY_ROLE[role] ?? GROUP_BY_TYPE[type] ?? 'information';
}

/**
 * Whether a `link` with this `@role` is a family navigation link.
 *
 * @param {string|null|undefined} role The `@role` of the link.
 * @returns {boolean} True for `parent`, `next`, and `previous`.
 */
export function isFamilyNavigationRole(role) {
  return FAMILY_NAVIGATION_ROLES.has(String(role || ''));
}

/**
 * Whether a topic tree element holds links, and all of them are family
 * navigation links. A `linkpool` or a `linklist` of such links then renders
 * nothing.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/types').ElementNode} node The element.
 * @returns {boolean} True when the element has links and shows none of them.
 */
export function holdsOnlyFamilyNavigationLinks(node) {
  const roles = linkRoles(node);
  return roles.length > 0 && roles.every(isFamilyNavigationRole);
}

/**
 * The attributes of the links of a `linkpool` that a page shows, the links of
 * nested pools included.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/types').ElementNode} pool The `linkpool`.
 * @returns {Array<Record<string, string>>} The attributes of each link.
 */
export function shownPoolLinkAttrs(pool) {
  return pool.children.flatMap((child) => {
    if (child.kind !== 'element') return [];
    const childClass = DitaClass.of(child);
    if (childClass.hasToken('topic/linkpool')) return shownPoolLinkAttrs(child);
    if (!childClass.hasToken('topic/link') || isFamilyNavigationRole(child.attrs.role)) return [];
    return [child.attrs];
  });
}

/**
 * The `@role` of each `link` in an element, the element included.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/types').ElementNode} node The element.
 * @returns {string[]} The roles, an empty string for a link with no role.
 */
function linkRoles(node) {
  const known = LINK_ROLES.get(node);
  if (known) return known;
  const roles = DitaClass.of(node).hasToken('topic/link')
    ? [String(node.attrs?.role || '')]
    : node.children.flatMap((child) => (child.kind === 'element' ? linkRoles(child) : []));
  LINK_ROLES.set(node, roles);
  return roles;
}
