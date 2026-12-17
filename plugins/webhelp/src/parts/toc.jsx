/**
 * `Toc` — the table of contents, at any depth.
 *
 * `Toc.Root` with no children draws the whole tree. A template that wants the
 * inside writes `Toc.Tree` and one `Toc.Item`, and that item is the template of
 * every entry at every depth: the parts inside it read the entry of the item
 * they render in (`docs/architecture/customize-pages.md`).
 *
 * The nested list is automatic: an expanded item renders `Toc.ItemGroup` after
 * its template, unless the template already holds one.
 *
 * The markup is the WAI-ARIA tree pattern: `Toc.Tree` is the tree,
 * `Toc.ItemGroup` is a group, and `Toc.ItemLink` is the entry. The keyboard is
 * in `./toc-keyboard.js`.
 */

import { Children, createContext, isValidElement, useEffect, useMemo, useRef } from 'react';

import { Part, createNamespace, useItemContext } from './part.jsx';
import { PartLink } from './topic.jsx';
import { TOC_RECIPE } from './recipes.js';
import { TOC_ITEM_ID_ATTRIBUTE, TocTreeProvider, useTocTreeControl, useTocTreeKeyboard } from './toc-keyboard.js';

/** @typedef {import('./part.jsx').TocState} TocState */

/**
 * Replace one entry of the tree. It runs inside the render of the level, so it
 * returns elements and calls no hook.
 *
 * @typedef {(item: import('../hooks.jsx').TocEntry, defaultNode: import('react').ReactNode) => import('react').ReactNode} TocRenderItem
 */

/** @type {import('./part.jsx').PartNamespace<TocState>} */
const toc = createNamespace('Toc', TOC_RECIPE);
const { usePartClass, useNamespaceState } = toc;

/** @type {import('react').Context<import('../hooks.jsx').TocEntry|undefined>} The entry of the enclosing `Toc.Item`. */
const TocItemContext = createContext(undefined);

/** Separator of the entry ids one render effect depends on. */
const ID_LIST_SEPARATOR = '\u001e';

/**
 * Read the entry of the enclosing `Toc.Item`.
 *
 * @returns {import('../hooks.jsx').TocEntry} The TOC entry.
 */
export function useTocItem() {
  return useItemContext(TocItemContext, 'Toc part used outside Toc.Item');
}

/**
 * The table of contents of the current publication.
 *
 * @param {import('./part.jsx').RootProps & {value?: TocState, renderItem?: TocRenderItem|null}} props
 *   The TOC state, the entry renderer, the item template, and the root props.
 * @returns {import('react').ReactElement} The table of contents.
 */
export function TocRoot({ renderItem = null, children = null, ...props }) {
  return toc.renderRoot({ ...props, children: children ?? <TocTree renderItem={renderItem} /> }, { state: props.value?.status });
}

/** Drive the `Toc` parts from a TOC state the template owns. */
export const TocRootProvider = toc.RootProvider;

/**
 * The tree of the TOC state in effect. It takes one tab stop, and the arrow
 * keys move between entries inside it.
 *
 * @param {{className?: string, label?: string, renderItem?: TocRenderItem|null, children?: import('react').ReactNode}} props
 *   Class string, accessible name (only the tree takes one, so a screen reader
 *   does not repeat it at each level), entry renderer, and item template.
 * @returns {import('react').ReactElement} The tree.
 */
export function TocTree({ className = '', label = 'Table of contents', renderItem = null, children = null, ...rest }) {
  const state = useNamespaceState();
  const { setTreeElement, handleTreeKeyDown, treeControl } = useTocTreeKeyboard();
  return (
    <TocTreeProvider value={treeControl}>
      <Part
        scope="toc"
        part="tree"
        element="ul"
        ref={setTreeElement}
        role="tree"
        aria-label={label || undefined}
        onKeyDown={handleTreeKeyDown}
        className={usePartClass('tree', className)}
        {...rest}
      >
        <TocEntries entries={state.tree} template={children} renderItem={renderItem} />
      </Part>
    </TocTreeProvider>
  );
}

/**
 * One TOC entry. Renders once per entry of the enclosing tree or group.
 *
 * @param {{className?: string, children?: import('react').ReactNode}} props Class string and item template.
 * @returns {import('react').ReactElement} The entry.
 */
export function TocItem({ className = '', children = null, ...rest }) {
  const entry = useTocItem();
  const template = children ?? <TocItemLink />;
  return (
    <Part
      scope="toc"
      part="item"
      element="li"
      state={entry.current ? 'current' : undefined}
      attributes={{ 'data-depth': entry.depth, 'data-expanded': entry.hasChildren ? String(entry.expanded) : undefined }}
      // The entry of the tree is the row inside this list item, so the list
      // item carries no role: a tree owns entries and groups only.
      role="none"
      className={usePartClass('item', className)}
      {...rest}
    >
      {template}
      {holdsPart(template, TocItemGroup) ? null : <TocItemGroup template={children} />}
    </Part>
  );
}

/**
 * The link of one TOC entry. The row carries the name, the disclosure state,
 * and the tab stop of the entry.
 *
 * @param {{className?: string, asChild?: boolean, children?: import('react').ReactNode}} props
 *   Class string, child element mode, and link label.
 * @returns {import('react').ReactElement} The link.
 */
export function TocItemLink({ className = '', children = null, ...rest }) {
  const entry = useTocItem();
  const state = useNamespaceState();
  const control = useTocTreeControl();
  const active = control?.activeItemId;
  /** @type {import('./part.jsx').PartProps} */
  const partProps = {
    scope: 'toc',
    part: 'item-link',
    state: entry.current ? 'current' : undefined,
    attributes: { 'data-depth': entry.depth, [TOC_ITEM_ID_ATTRIBUTE]: entry.id },
    className: usePartClass('itemLink', className),
    role: 'treeitem',
    'aria-expanded': entry.hasChildren ? (entry.expanded ? 'true' : 'false') : undefined,
    'aria-current': entry.current ? 'page' : undefined,
    title: typeof entry.title === 'string' ? entry.title : undefined,
    // Before the keyboard picked a row, the entry of the topic on screen
    // carries the tab stop, which is also what the server render writes.
    ...(control && {
      tabIndex: (active === null ? entry.current : active === entry.id) ? 0 : -1,
      onFocus: (event) => control.setActiveItem(entry.id, event.currentTarget),
    }),
    ...rest,
  };
  const label = children ?? entry.title;
  if (!entry.href) return <Part {...partProps} element="span">{label}</Part>;
  return <Part {...partProps} element={PartLink} href={entry.href} onClick={() => state.notifyNavigate?.(entry)}>{label}</Part>;
}

/**
 * The expand and collapse control of one TOC entry, for a pointer. The
 * keyboard opens and closes a branch on the row itself, so this control is
 * hidden from assistive technology and stays out of the tab order. Renders
 * nothing for an entry with no children.
 *
 * @param {{className?: string, children?: import('react').ReactNode}} props Class string and glyph.
 * @returns {import('react').ReactElement|null} The control, or null.
 */
export function TocItemIndicator({ className = '', children = null, ...rest }) {
  const entry = useTocItem();
  const state = useNamespaceState();
  const indicatorClass = usePartClass('itemIndicator', className);
  if (!entry.hasChildren) return null;
  return (
    <Part
      scope="toc"
      part="item-indicator"
      element="button"
      type="button"
      state={entry.expanded ? 'expanded' : 'collapsed'}
      aria-hidden="true"
      tabIndex={-1}
      onClick={() => (entry.expanded ? state.collapse?.(entry.id) : state.expand?.(entry.id))}
      className={indicatorClass}
      {...rest}
    >
      {children ?? <TocChevron expanded={entry.expanded} />}
    </Part>
  );
}

/**
 * The nested list of one TOC entry. Renders nothing while the entry is collapsed.
 *
 * @param {{className?: string, template?: import('react').ReactNode}} props
 *   Class string, and the item template of the nested entries.
 * @returns {import('react').ReactElement|null} The nested list, or null.
 */
export function TocItemGroup({ className = '', template = null, ...rest }) {
  const entry = useTocItem();
  const groupClass = usePartClass('itemGroup', className);
  if (!entry.hasChildren || !entry.expanded) return null;
  return (
    <Part scope="toc" part="item-group" element="ul" attributes={{ 'data-depth': entry.depth + 1 }} role="group" className={groupClass} {...rest}>
      <TocEntries entries={entry.children} template={template} renderItem={null} />
    </Part>
  );
}

/** The `Toc` namespace. */
export const Toc = {
  Root: TocRoot,
  RootProvider: TocRootProvider,
  Tree: TocTree,
  Item: TocItem,
  ItemLink: TocItemLink,
  ItemIndicator: TocItemIndicator,
  ItemGroup: TocItemGroup,
  Context: toc.Context,
};

/**
 * Render one level of entries against one item template, and publish the
 * level to the keyboard of the tree, so a key press on a row opens and closes
 * the branches of that level.
 *
 * @param {{entries: import('../hooks.jsx').TocEntry[], template: import('react').ReactNode, renderItem: TocRenderItem|null}} props
 *   The entries, the item template, and the entry renderer.
 * @returns {import('react').ReactNode} The rendered level.
 */
function TocEntries({ entries, template, renderItem }) {
  const state = useNamespaceState();
  const stateRef = useRef(state);
  stateRef.current = state;
  const registerLevel = useTocTreeControl()?.registerLevel;
  // Joined into one string each, because an array is a new value on every render.
  const levelIds = (entries || []).map((entry) => entry.id).join(ID_LIST_SEPARATOR);
  const branchIds = (entries || []).filter((entry) => entry.hasChildren).map((entry) => entry.id).join(ID_LIST_SEPARATOR);
  useEffect(() => {
    if (!registerLevel) return undefined;
    const split = (joined) => (joined ? joined.split(ID_LIST_SEPARATOR) : []);
    const expand = (id) => stateRef.current.expand?.(id);
    return registerLevel(split(levelIds), {
      setExpanded: (id, expanded) => (expanded ? expand(id) : stateRef.current.collapse?.(id)),
      expandAll: () => split(branchIds).forEach(expand),
    });
  }, [registerLevel, levelIds, branchIds]);

  return (entries || []).map((entry) => (
    <TocItemContext.Provider key={entry.id} value={entry}>
      <TocEntry entry={entry} template={template} renderItem={renderItem} />
    </TocItemContext.Provider>
  ));
}

/**
 * Render one entry, and give `renderItem` the default node to wrap. A template
 * may be the whole list item or only the row inside it.
 *
 * @param {{entry: import('../hooks.jsx').TocEntry, template: import('react').ReactNode, renderItem: TocRenderItem|null}} props
 *   The entry, the item template, and the entry renderer.
 * @returns {import('react').ReactNode} The rendered entry.
 */
function TocEntry({ entry, template, renderItem }) {
  const defaultNode = useMemo(() => {
    if (!template) return <TocItem><TocItemIndicator /><TocItemLink /></TocItem>;
    return holdsPart(template, TocItem) ? template : <TocItem>{template}</TocItem>;
  }, [template]);
  return renderItem ? renderItem(entry, defaultNode) : defaultNode;
}

/**
 * Whether a template holds one part directly.
 *
 * @param {import('react').ReactNode} template The item template.
 * @param {import('react').FunctionComponent} part The part to look for.
 * @returns {boolean} True when the template holds it.
 */
function holdsPart(template, part) {
  return Children.toArray(template).some((child) => isValidElement(child) && child.type === part);
}

/**
 * The disclosure chevron of the default indicator.
 *
 * @param {{expanded: boolean}} props Whether the entry is expanded.
 * @returns {import('react').ReactElement} The glyph.
 */
function TocChevron({ expanded }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className={`h-3.5 w-3.5 transition-transform duration-150 ${expanded ? 'rotate-90' : ''}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 3.5 5 4.5-5 4.5" />
    </svg>
  );
}
