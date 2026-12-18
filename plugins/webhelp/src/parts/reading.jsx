/**
 * `Reading` — the reading layout, the reading measure, and the print rules.
 *
 * These parts own the column widths, the sticky offsets, the small-screen
 * drawer, and the rules that survive a long unbreakable word. A template
 * composes them and writes no layout rule
 * (`docs/architecture/customize-pages.md`).
 *
 * `Reading.Rail`, `Reading.Column`, and `Reading.Aside` must be direct children
 * of `Reading.Root`: the root places them side by side in one shell row and
 * keeps every other child above or below that row, in the order it was written.
 * The root reads the type of each child, so a wrapper of a row part declares
 * itself with {@link markReadingRow}.
 */

import { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react';

import { Part, createNamespace, splitStylingProps } from './part.jsx';
import { READING_RECIPE } from './recipes.js';

/**
 * State of the `Reading` namespace: the small-screen rail drawer of the shell.
 *
 * @typedef {object} ReadingLayoutState
 * @property {boolean} [railOpen] Whether the drawer is open.
 * @property {(open: boolean) => void} [setRailOpen] Set the drawer state.
 * @property {() => void} [toggleRail] Open a closed drawer, close an open one.
 * @property {import('react').RefObject<HTMLElement|null>} [railRef] The element of the rail.
 */

/**
 * Which of the three row positions a component renders, and a component that
 * carries that mark.
 *
 * @typedef {'rail'|'column'|'aside'} ReadingRowPart
 * @typedef {import('react').FunctionComponent & {readingRow?: ReadingRowPart}} ReadingRowComponent
 */

/** @type {import('./part.jsx').PartNamespace<ReadingLayoutState>} */
const reading = createNamespace('Reading', READING_RECIPE);
const { StylingProvider, StateContext, usePartClass, useNamespaceState, useOptionalNamespaceState } = reading;

/** Read the reading-layout state of the enclosing `Reading.Root`. */
export const useReadingLayout = useNamespaceState;

/**
 * Declare that a component renders one of the row parts.
 *
 * @param {ReadingRowComponent} component The component.
 * @param {ReadingRowPart} part The row part it renders.
 * @returns {ReadingRowComponent} The same component.
 */
export function markReadingRow(component, part) {
  component.readingRow = part;
  return component;
}

/**
 * The reading shell: the page frame, the small-screen drawer state, and the
 * backdrop that closes the drawer.
 *
 * @param {import('./part.jsx').RootProps & {railCloseKey?: string|null}} props
 *   Props of the shell. `railCloseKey` closes the drawer when it changes: a
 *   template passes the route of the topic on screen, because the drawer is
 *   modal and must not stay open behind the topic a reader just opened.
 * @returns {import('react').ReactElement} The reading shell.
 */
export function ReadingRoot({ railCloseKey = null, className = '', children, ...props }) {
  const { styling, rest } = splitStylingProps(props);
  const [railOpen, setRailOpen] = useState(false);
  const railRef = useRef(/** @type {HTMLElement|null} */ (null));
  const state = useMemo(() => ({ railOpen, setRailOpen, toggleRail: () => setRailOpen((open) => !open), railRef }), [railOpen]);
  useEffect(() => setRailOpen(false), [railCloseKey]);
  useDrawerFocus(railOpen, setRailOpen, railRef);
  return (
    <StylingProvider {...styling}>
      <StateContext.Provider value={state}>
        <ReadingFrame railOpen={railOpen} onCloseRail={() => setRailOpen(false)} className={className} {...rest}>
          {children}
        </ReadingFrame>
      </StateContext.Provider>
    </StylingProvider>
  );
}

/**
 * The button that opens and closes the small-screen rail drawer. It shows a
 * menu icon when the caller gives no icon, and it is hidden from `lg` up,
 * where the rail is a column and not a drawer.
 *
 * @param {{className?: string, children?: import('react').ReactNode}} props Class string and icon.
 * @returns {import('react').ReactElement} The trigger.
 */
export function ReadingRailTrigger({ className = '', children = null, ...rest }) {
  const { railOpen, toggleRail } = useNamespaceState();
  return (
    <Part
      scope="reading"
      part="rail-trigger"
      element="button"
      type="button"
      state={railOpen ? 'open' : 'closed'}
      aria-expanded={railOpen}
      aria-label={railOpen ? 'Close table of contents' : 'Open table of contents'}
      onClick={toggleRail}
      className={usePartClass('railClose', className)}
      {...rest}
    >
      {children ?? <MenuGlyph />}
    </Part>
  );
}

/**
 * The rail beside the reading column: a drawer below `lg`, a sticky column above.
 *
 * @param {{className?: string, label?: string, children?: import('react').ReactNode}} props
 *   Class string, accessible name, and rail content.
 * @returns {import('react').ReactElement} The rail.
 */
export function ReadingRail({ className = '', label = 'Table of contents', children, ...rest }) {
  const layout = useOptionalNamespaceState();
  const railOpen = Boolean(layout?.railOpen);
  const headerClass = usePartClass('railHeader');
  const titleClass = usePartClass('railTitle');
  const scrollClass = usePartClass('railScroll');
  return (
    <Part
      scope="reading"
      part="rail"
      element="nav"
      state={railOpen ? 'open' : 'closed'}
      aria-label={label}
      className={usePartClass('rail', className)}
      ref={layout?.railRef}
      {...rest}
    >
      <div className={headerClass}>
        <span className={titleClass}>{label}</span>
        {/* The drawer shows this button only while it is open, so its name never says "Open". */}
        {layout ? <ReadingRailTrigger aria-label="Close table of contents"><CloseGlyph /></ReadingRailTrigger> : null}
      </div>
      <div className={scrollClass}>{children}</div>
    </Part>
  );
}

/**
 * The right rail. It gives its width back when it holds nothing to show,
 * because below the `wide` screen that width keeps the reading measure.
 *
 * @param {{className?: string, reserved?: boolean, label?: string, children?: import('react').ReactNode}} props
 *   Class string, whether the rail has content, accessible name, and content.
 * @returns {import('react').ReactElement} The right rail.
 */
export function ReadingAside({ className = '', reserved = true, label = 'On this page', children, ...rest }) {
  const base = usePartClass('aside', className);
  const width = usePartClass(reserved ? 'asideReserved' : 'asideCollapsed');
  return (
    <Part
      scope="reading"
      part="aside"
      element="aside"
      state={reserved ? 'reserved' : 'collapsed'}
      aria-label={label}
      className={`${base} ${width}`.trim()}
      {...rest}
    >
      {children}
    </Part>
  );
}

/** The reading column. Carries the reading measure and the type scale. */
export const ReadingColumn = reading.leaf('column', 'main', { id: 'wh-main' });

/** The bar under the header, which holds the trail and the topic actions. */
export const ReadingBar = reading.leaf('bar', 'div', { 'data-wh-toolbar': true });

/** The link that jumps a keyboard reader past the chrome. */
export const ReadingSkipLink = reading.leaf('skip-link', 'a', { href: '#wh-main', children: 'Skip to content' });

markReadingRow(ReadingRail, 'rail');
markReadingRow(ReadingColumn, 'column');
markReadingRow(ReadingAside, 'aside');

/** The `Reading` namespace. */
export const Reading = {
  Root: ReadingRoot,
  Bar: ReadingBar,
  Rail: ReadingRail,
  RailTrigger: ReadingRailTrigger,
  Column: ReadingColumn,
  Aside: ReadingAside,
  SkipLink: ReadingSkipLink,
  Context: reading.Context,
};

/**
 * Place the children of {@link ReadingRoot}: the row parts share one shell row,
 * and every other child keeps its position above or below it. The row starts
 * at the first row child, so a header stays above and a footer goes below.
 *
 * @param {{railOpen: boolean, onCloseRail: () => void, className: string, children: import('react').ReactNode}} props
 *   The drawer state, the close handler, the class string, and the children.
 * @returns {import('react').ReactElement} The placed shell.
 */
function ReadingFrame({ railOpen, onCloseRail, className, children, ...rest }) {
  const rootClass = usePartClass('root', className);
  const shellClass = usePartClass('shell');
  const backdropClass = usePartClass('backdrop');
  const list = Children.toArray(children);
  const isRow = (child) => isValidElement(child) && typeof child.type !== 'string'
    && Boolean(/** @type {ReadingRowComponent} */ (child.type).readingRow);
  const first = list.findIndex(isRow);
  const above = first < 0 ? list : list.slice(0, first);
  const remainder = first < 0 ? [] : list.slice(first);
  const row = remainder.filter(isRow);
  return (
    <Part scope="reading" part="root" className={rootClass} {...rest}>
      {above}
      {railOpen ? <div className={backdropClass} role="presentation" onClick={onCloseRail} /> : null}
      {row.length ? <div data-scope="reading" data-part="shell" className={shellClass}>{row}</div> : null}
      {remainder.filter((child) => !isRow(child))}
    </Part>
  );
}

/** Where the focus goes when the drawer opens, first match first. */
const DRAWER_FOCUS_TARGETS = ['[role="treeitem"][tabindex="0"]', '[aria-current="page"]', 'a[href]', 'button'];

/**
 * Make the small-screen drawer act as a dialog. Escape closes it. When it
 * opens, the focus moves to the current entry of the table of contents, or to
 * the first control of the rail. When it closes, the focus goes back to the
 * element that opened it, if the focus is still in the rail.
 *
 * @param {boolean} railOpen Whether the drawer is open.
 * @param {(open: boolean) => void} setRailOpen Set the drawer state.
 * @param {import('react').RefObject<HTMLElement|null>} railRef The element of the rail.
 * @returns {void}
 */
function useDrawerFocus(railOpen, setRailOpen, railRef) {
  const opener = useRef(/** @type {HTMLElement|null} */ (null));
  useEffect(() => {
    const rail = railRef.current;
    if (!railOpen) {
      // The DOM gives `activeElement` as an `Element`; a focused element is an `HTMLElement`.
      const focused = /** @type {HTMLElement|null} */ (document.activeElement);
      if (opener.current && (!focused || focused === document.body || rail?.contains(focused))) opener.current.focus();
      opener.current = null;
      return undefined;
    }
    opener.current = /** @type {HTMLElement|null} */ (document.activeElement);
    const target = DRAWER_FOCUS_TARGETS.map((selector) => rail?.querySelector(selector)).find(Boolean);
    if (target instanceof HTMLElement) target.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setRailOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [railOpen, setRailOpen, railRef]);
}

/**
 * The default icon of the drawer trigger.
 *
 * @returns {import('react').ReactElement} An `svg` with three bars, hidden from readers.
 */
function MenuGlyph() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

/**
 * The close glyph of the drawer header.
 *
 * @returns {import('react').ReactElement} An `svg` cross, hidden from readers.
 */
function CloseGlyph() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}
