/**
 * The navigation parts around the topic: `Breadcrumb`, `Outline`, and `Pager`.
 *
 * Each `Root` with no children draws the whole part, and renders nothing when
 * it has nothing to show. A template that wants the inside writes the item
 * parts, and every part inside an item reads the entry it renders
 * (`docs/architecture/customize-pages.md`).
 *
 * - `Breadcrumb` is the trail that says where a topic sits. The last crumb is
 *   the page on screen and never links to itself.
 * - `Outline` lists the sections of the topic on screen and marks the one the
 *   reader is in. Its state comes from `useOutline()`.
 * - `Pager` links the previous and the next topic in reading order, for the
 *   reader who finished the page.
 */

import { createContext } from 'react';

import { Part, createNamespace, useItemContext } from './part.jsx';
import { PartLink } from './topic.jsx';
import { BREADCRUMB_RECIPE, OUTLINE_RECIPE, PAGER_RECIPE } from './recipes.js';

/**
 * @typedef {import('./part.jsx').RootProps} RootProps
 * @typedef {{className?: string, children?: import('react').ReactNode}} ItemProps
 */

// ---------------------------------------------------------------------------
// Breadcrumb
// ---------------------------------------------------------------------------

/**
 * One crumb, as `Breadcrumb.Items` publishes it.
 *
 * @typedef {object} BreadcrumbCrumbEntry
 * @property {string} label Text of the crumb.
 * @property {string|null} [href] Route of the crumb, null when it does not link.
 * @property {boolean} current Whether the crumb is the page on screen.
 * @property {number} position Index of the crumb. The first crumb has no separator.
 */

/** @type {import('./part.jsx').PartNamespace<import('./part.jsx').BreadcrumbState>} */
const breadcrumb = createNamespace('Breadcrumb', BREADCRUMB_RECIPE);

/** @type {import('react').Context<BreadcrumbCrumbEntry|undefined>} */
const CrumbContext = createContext(undefined);

/**
 * The crumbs of a trail that have a label.
 *
 * @param {import('./part.jsx').BreadcrumbState|undefined} state The trail state.
 * @returns {import('./part.jsx').BreadcrumbCrumbSource[]} The crumbs.
 */
const crumbsOf = (state) => (state?.trail || []).filter((entry) => entry && entry.label);

/**
 * Read the crumb of the enclosing `Breadcrumb.Item`.
 *
 * @returns {BreadcrumbCrumbEntry} The crumb.
 */
export function useBreadcrumbItem() {
  return useItemContext(CrumbContext, 'Breadcrumb part used outside Breadcrumb.Item');
}

/**
 * The breadcrumb trail of the current topic. A single crumb is not a trail: on
 * the landing page it is the publication title, which the page already says.
 *
 * @param {RootProps & {value?: import('./part.jsx').BreadcrumbState}} props The trail state and the root props.
 * @returns {import('react').ReactElement|null} The trail, or null below two crumbs.
 */
export function BreadcrumbRoot({ children = null, ...props }) {
  if (crumbsOf(props.value).length < 2) return null;
  return breadcrumb.renderRoot({ ...props, children: children ?? <BreadcrumbItems /> }, { element: 'nav', 'aria-label': 'Breadcrumb' });
}

/**
 * The list of crumbs.
 *
 * @param {ItemProps} props Class string and crumb template.
 * @returns {import('react').ReactElement} The list.
 */
export function BreadcrumbItems({ className = '', children = null, ...rest }) {
  const entries = crumbsOf(breadcrumb.useNamespaceState());
  return (
    <Part scope="breadcrumb" part="items" element="ol" className={breadcrumb.usePartClass('items', className)} {...rest}>
      {entries.map((entry, index) => (
        <CrumbContext.Provider key={`${entry.label}-${index}`} value={{ ...entry, current: index === entries.length - 1, position: index }}>
          {children ?? <BreadcrumbItem />}
        </CrumbContext.Provider>
      ))}
    </Part>
  );
}

/**
 * One crumb: the separator before it, then its link or its label.
 *
 * @param {ItemProps} props Class string and crumb content.
 * @returns {import('react').ReactElement} The crumb.
 */
export function BreadcrumbItem({ className = '', children = null, ...rest }) {
  const crumb = useBreadcrumbItem();
  const itemClass = breadcrumb.usePartClass('item', className);
  const layoutClass = breadcrumb.usePartClass(crumb.current ? 'itemCurrent' : 'itemAncestor');
  return (
    <Part scope="breadcrumb" part="item" element="li" state={crumb.current ? 'current' : undefined} className={`${itemClass} ${layoutClass}`.trim()} {...rest}>
      {children ?? (
        <>
          {crumb.position > 0 ? <BreadcrumbSeparator /> : null}
          <BreadcrumbLink />
        </>
      )}
    </Part>
  );
}

/**
 * The link of one crumb, or its plain label when it is the page on screen.
 *
 * @param {ItemProps} props Class string and link label.
 * @returns {import('react').ReactElement} The link or the label.
 */
export function BreadcrumbLink({ className = '', children = null, ...rest }) {
  const crumb = useBreadcrumbItem();
  const textClass = breadcrumb.usePartClass(crumb.current ? 'current' : 'text', className);
  const linkClass = breadcrumb.usePartClass('link', className);
  const title = typeof crumb.label === 'string' ? crumb.label : undefined;
  if (!crumb.href || crumb.current) {
    return (
      <Part
        scope="breadcrumb"
        part="text"
        element="span"
        state={crumb.current ? 'current' : undefined}
        aria-current={crumb.current ? 'page' : undefined}
        title={title}
        className={textClass}
        {...rest}
      >
        {children ?? crumb.label}
      </Part>
    );
  }
  return (
    <Part scope="breadcrumb" part="link" element={PartLink} href={crumb.href} title={title} className={linkClass} {...rest}>
      {children ?? crumb.label}
    </Part>
  );
}

/** The separator between two crumbs. */
export const BreadcrumbSeparator = breadcrumb.leaf('separator', 'span', { 'aria-hidden': true, children: '/' });

/** Drive the `Breadcrumb` parts from a trail the template owns. */
export const BreadcrumbRootProvider = breadcrumb.RootProvider;

/** The `Breadcrumb` namespace. */
export const Breadcrumb = {
  Root: BreadcrumbRoot,
  RootProvider: BreadcrumbRootProvider,
  Items: BreadcrumbItems,
  Item: BreadcrumbItem,
  Link: BreadcrumbLink,
  Separator: BreadcrumbSeparator,
  Context: breadcrumb.Context,
};

// ---------------------------------------------------------------------------
// Outline
// ---------------------------------------------------------------------------

/** @type {import('./part.jsx').PartNamespace<import('./part.jsx').OutlineState>} */
const outline = createNamespace('Outline', OUTLINE_RECIPE);

/** @type {import('react').Context<import('./part.jsx').OutlineItemEntry|undefined>} */
const OutlineItemContext = createContext(undefined);

/**
 * Read the heading of the enclosing `Outline.Item`.
 *
 * @returns {import('./part.jsx').OutlineItemEntry} The heading.
 */
export function useOutlineItem() {
  return useItemContext(OutlineItemContext, 'Outline part used outside Outline.Item');
}

/**
 * The in-page outline of the current topic. A topic with no sections has no
 * outline, and the reading layout gives the gutter back.
 *
 * @param {RootProps & {value?: import('./part.jsx').OutlineState, label?: string}} props
 *   The outline state, the heading above the list, and the root props.
 * @returns {import('react').ReactElement|null} The outline, or null.
 */
export function OutlineRoot({ label = 'On this page', children = null, ...props }) {
  if (!props.value?.headings?.length) return null;
  const content = children ?? (
    <>
      <OutlineLabel>{label}</OutlineLabel>
      <OutlineList />
    </>
  );
  return outline.renderRoot({ ...props, children: content }, { element: 'nav', 'aria-label': label });
}

/** The label above the outline list. */
export const OutlineLabel = outline.leaf('label', 'h2', { children: 'On this page' });

/**
 * The list of headings.
 *
 * @param {ItemProps} props Class string and item template.
 * @returns {import('react').ReactElement} The list.
 */
export function OutlineList({ className = '', children = null, ...rest }) {
  const state = outline.useNamespaceState();
  const headings = state.headings || [];
  const minLevel = headings.reduce((lowest, entry) => Math.min(lowest, entry.level), 6);
  return (
    <Part scope="outline" part="list" element="ul" className={outline.usePartClass('list', className)} {...rest}>
      {headings.map((heading) => (
        <OutlineItemContext.Provider key={heading.id} value={{ ...heading, active: heading.id === state.activeId, nested: heading.level > minLevel }}>
          {children ?? <OutlineItem />}
        </OutlineItemContext.Provider>
      ))}
    </Part>
  );
}

/**
 * One heading of the outline.
 *
 * @param {ItemProps} props Class string and item content.
 * @returns {import('react').ReactElement} The item.
 */
export function OutlineItem({ className = '', children = null, ...rest }) {
  const heading = useOutlineItem();
  return (
    <Part scope="outline" part="item" element="li" state={heading.active ? 'active' : undefined} className={outline.usePartClass('item', className)} {...rest}>
      {children ?? <OutlineItemLink />}
    </Part>
  );
}

/**
 * The link of one heading. It jumps without the address-bar jump of a raw
 * hash change, and leaves the address shareable.
 *
 * @param {ItemProps} props Class string and link label.
 * @returns {import('react').ReactElement} The link.
 */
export function OutlineItemLink({ className = '', children = null, ...rest }) {
  const heading = useOutlineItem();
  const state = outline.useNamespaceState();
  return (
    <Part
      scope="outline"
      part="item-link"
      element="a"
      href={`#${heading.id}`}
      state={heading.active ? 'active' : undefined}
      attributes={{ 'data-nested': String(heading.nested), 'data-level': heading.level }}
      aria-current={heading.active ? 'true' : undefined}
      onClick={(event) => state.jumpTo?.(event, heading.id)}
      className={outline.usePartClass('itemLink', className)}
      {...rest}
    >
      {children ?? heading.text}
    </Part>
  );
}

/** Drive the `Outline` parts from a heading list the template owns. */
export const OutlineRootProvider = outline.RootProvider;

/** The `Outline` namespace. */
export const Outline = {
  Root: OutlineRoot,
  RootProvider: OutlineRootProvider,
  Label: OutlineLabel,
  List: OutlineList,
  Item: OutlineItem,
  ItemLink: OutlineItemLink,
  Context: outline.Context,
};

// ---------------------------------------------------------------------------
// Pager
// ---------------------------------------------------------------------------

/** @type {import('./part.jsx').PartNamespace<import('./part.jsx').ReadingOrderState>} */
const pager = createNamespace('Pager', PAGER_RECIPE);

/**
 * The previous and next cards under the topic body.
 *
 * @param {RootProps & {value?: import('./part.jsx').ReadingOrderState}} props The reading order and the root props.
 * @returns {import('react').ReactElement|null} The pager, or null on a page
 *   outside the reading order.
 */
export function PagerRoot({ children = null, ...props }) {
  if (!props.value?.previous && !props.value?.next) return null;
  const content = children ?? (
    <>
      <PagerPrevious />
      <PagerNext />
    </>
  );
  return pager.renderRoot({ ...props, children: content }, { element: 'nav', 'aria-label': 'Topic navigation' });
}

/**
 * The card of the preceding topic, or a spacer that keeps the next card on its
 * own side of the row.
 *
 * @param {{className?: string, label?: string}} props Class string and direction label.
 * @returns {import('react').ReactElement} The card or the spacer.
 */
export function PagerPrevious({ label = 'Previous', ...rest }) {
  return <PagerCard topic={pager.useNamespaceState().previous} direction="previous" label={label} {...rest} />;
}

/**
 * The card of the following topic, or a spacer.
 *
 * @param {{className?: string, label?: string}} props Class string and direction label.
 * @returns {import('react').ReactElement} The card or the spacer.
 */
export function PagerNext({ label = 'Next', ...rest }) {
  return <PagerCard topic={pager.useNamespaceState().next} direction="next" label={label} {...rest} />;
}

/** Drive the `Pager` parts from a reading order the template owns. */
export const PagerRootProvider = pager.RootProvider;

/** The `Pager` namespace. */
export const Pager = {
  Root: PagerRoot,
  RootProvider: PagerRootProvider,
  Previous: PagerPrevious,
  Next: PagerNext,
  Context: pager.Context,
};

/**
 * One pager card, or the spacer that stands in for a missing neighbour.
 *
 * @param {{topic: import('./part.jsx').ReadingNeighbour, direction: 'previous'|'next', label: string, className?: string}} props
 *   The neighbour, which neighbour it is, the direction label, and the class string.
 * @returns {import('react').ReactElement} The card or the spacer.
 */
function PagerCard({ topic, direction, label, className = '', ...rest }) {
  const cardClass = pager.usePartClass('card', className);
  const iconClass = pager.usePartClass('icon');
  const directionClass = pager.usePartClass('direction');
  const labelClass = pager.usePartClass('label');
  const spacerClass = pager.usePartClass('spacer');
  if (!topic) return <span aria-hidden data-scope="pager" data-part={`${direction}-spacer`} className={spacerClass} />;
  return (
    <Part scope="pager" part={direction} element={PartLink} href={topic.href} rel={direction === 'previous' ? 'prev' : 'next'} className={cardClass} {...rest}>
      <span className={iconClass}>
        <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d={direction === 'previous' ? 'M12 4.5 6.8 10l5.2 5.5' : 'M8 4.5 13.2 10 8 15.5'} />
        </svg>
      </span>
      <span className="min-w-0">
        <span className={directionClass}>{label}</span>
        <span className={labelClass}>{topic.label}</span>
      </span>
    </Part>
  );
}
