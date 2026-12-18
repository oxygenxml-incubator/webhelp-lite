/**
 * The class recipes of the part namespaces.
 *
 * Every string is a literal, and every colour is a semantic Tailwind name from
 * `plugins/elements/tailwind-preset.cjs`, so a part themes in every palette with
 * no `dark:` variant (`skills/webhelp-lite-theme/SKILL.md`).
 *
 * The side TOC, the in-page outline, and the current-item marker are one
 * navigation-list family in three placements, so the row metrics and the 2px
 * accent bar are the same strings in the three recipes.
 */

/**
 * `Reading` — the reading layout, the reading measure, and the print rules.
 *
 * `Reading.Root` owns the shell column cap and the hairline between the rail and
 * the reading column. `Reading.Rail` is an off-canvas drawer below `lg` and a
 * sticky in-flow column from `lg` up; the drawer state comes from
 * `data-state`, so the transform is an ordinary Tailwind variant.
 */
export const READING_RECIPE = Object.freeze({
  root: 'flex min-h-screen flex-col bg-surface-0',
  shell: 'mx-auto flex w-full max-w-publication flex-1 items-start gap-8 px-4 md:px-6 xl:gap-10',
  bar: 'wh-frosted-bar wh-print-hidden sticky top-header z-sticky flex h-toolbar shrink-0 items-center gap-3 border-b border-line-subtle px-4 backdrop-blur md:px-6',
  rail: [
    'wh-print-hidden fixed bottom-0 left-0 top-0 z-drawer flex w-[19rem] flex-col bg-surface-0 shadow-e3',
    // The drawer transform is scoped below `lg` rather than undone by a `lg:`
    // class. Tailwind sorts an arbitrary `data-[…]` variant after a responsive
    // one, so `lg:translate-x-0` would lose to the closed state and the rail
    // would stay off-canvas at every width.
    // `invisible` takes the closed drawer out of the tab order. On close, the
    // transition of `visibility` applies it after the slide. On open, only the
    // transform has a transition, so the drawer is visible at once and can take
    // the focus: a hidden element does not.
    'transition-[transform,visibility] duration-200 ease-out data-[state=open]:[transition-property:transform]',
    'max-lg:data-[state=closed]:invisible max-lg:data-[state=closed]:-translate-x-full max-lg:data-[state=open]:translate-x-0',
    'lg:sticky lg:top-sticky lg:z-0 lg:h-[calc(100vh-var(--wh-sticky-offset))] lg:w-toc lg:shrink-0',
    'lg:bg-transparent lg:shadow-none',
  ].join(' '),
  railScroll: 'wh-scroll flex-1 overflow-y-auto px-4 pb-10 lg:pl-0 lg:pr-5 lg:pt-6',
  railHeader: 'flex h-header shrink-0 items-center justify-between px-2 lg:hidden',
  railTitle: 'truncate px-2 text-sm font-semibold text-fg',
  railClose: 'inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg lg:hidden',
  backdrop: 'fixed inset-0 z-backdrop bg-[var(--wh-backdrop)] lg:hidden',
  // `wh-topic` carries the reading measure and the type scale
  // (`plugins/elements/styles/dita-content.css`). `wh-reading-area` keeps the
  // measure on the children of the column and lets a wide table grow past it
  // (`styles/app-shell.css`). A customization that widens the column sets
  // `--wh-measure` through `classNames.column`.
  column: 'wh-topic wh-reading-area min-w-0 flex-1 scroll-pb-8 py-8 pb-20',
  aside: 'wh-print-hidden wh-scroll sticky top-sticky hidden max-h-[calc(100vh-var(--wh-sticky-offset))] shrink-0 overflow-y-auto xl:block',
  // A topic with no outline gives the gutter back below the `wide` screen, where
  // the rail width is the difference between holding the reading measure and
  // squeezing it. Above it the shell has slack to spare.
  asideReserved: 'w-minitoc py-8',
  asideCollapsed: 'w-0 wide:w-minitoc',
  skipLink: 'wh-skip-link',
});

/** `Topic` — the topic article, its title, its body, and its load status. */
export const TOPIC_RECIPE = Object.freeze({
  root: '',
  title: 'text-3xl font-bold tracking-tight text-fg',
  body: '',
  status: 'animate-pulse space-y-5',
  statusBar: 'h-4 w-full rounded bg-skeleton',
  statusHeading: 'h-9 w-3/4 rounded bg-skeleton',
  errorTitle: 'text-3xl font-bold tracking-tight text-fg',
  errorText: 'mt-4 text-fg-secondary',
});

/** `Publication` — the landing list of a publication or a project. */
export const PUBLICATION_RECIPE = Object.freeze({
  title: 'text-3xl font-bold tracking-tight text-fg sm:text-4xl',
  cards: 'wh-landing m-0 grid list-none gap-4 p-0 sm:grid-cols-2',
  card: 'group flex h-full flex-col gap-2 rounded-lg border border-line-subtle bg-surface-0 p-5 no-underline shadow-e1 transition-colors hover:border-brand-300 hover:bg-brand-50',
  cardTitle: 'text-[1.0625rem] font-semibold leading-snug text-link',
  cardSummary: 'm-0 text-sm text-fg-secondary',
  cardMeta: 'wh-eyebrow',
});


/**
 * `Toc` — the table of contents, at any depth.
 *
 * The tree indentation and the guide rails are declared on `tree` with child
 * selectors, so a `Toc.Item` writes no layout class of its own and a
 * customization that replaces the item keeps the tree shape.
 */
export const TOC_RECIPE = Object.freeze({
  root: 'text-[0.8438rem]',
  tree: [
    // The tree is itself the outer list, so a nested list is `[&_ul]` and not
    // `[&_ul_ul]`. Indenting `[&_ul_ul]` leaves the first level of children flat
    // against its parent.
    '[&_ul]:mb-0 [&_ul]:mt-0 [&_ul]:list-none [&_ul]:p-0',
    '[&_ul]:ml-[0.9375rem] [&_ul]:border-l [&_ul]:border-line-subtle [&_ul]:pl-1',
    '[&_li]:my-0',
  ].join(' '),
  // The row of an entry is a fragment, so the list item is the flex row that
  // holds the expand control and the link. It wraps, and the nested list takes
  // the full width, so a child entry goes under its parent rather than beside it.
  item: 'flex min-w-0 flex-wrap items-start',
  itemLink: [
    'block min-w-0 flex-1 rounded-sm px-2 py-[0.3125rem] text-[0.8438rem] leading-[1.35] text-fg-secondary no-underline',
    'transition-colors hover:bg-surface-2 hover:text-fg',
    // The row is the one focusable element of the tree, so it shows the focus.
    // The ring is drawn inside the row, because the rail scrolls and an outset
    // ring is clipped at its edge.
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]',
    'focus-visible:outline-[var(--wh-focus-ring,currentColor)]',
    'data-[state=current]:relative data-[state=current]:bg-brand-50 data-[state=current]:font-semibold data-[state=current]:text-link',
    'data-[state=current]:before:absolute data-[state=current]:before:inset-y-0 data-[state=current]:before:left-0',
    'data-[state=current]:before:w-[2px] data-[state=current]:before:bg-brand-500 data-[state=current]:before:content-[""]',
  ].join(' '),
  itemIndicator: 'mt-[0.3125rem] inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg',
  itemGroup: 'w-full',
});

/** `Breadcrumb` — the trail above the topic. */
export const BREADCRUMB_RECIPE = Object.freeze({
  root: 'min-w-0 flex-1',
  items: 'm-0 flex w-full min-w-0 list-none items-center gap-1 p-0 text-sm',
  item: 'flex min-w-0 items-center gap-1',
  // The current page absorbs the truncation and the ancestors keep their width
  // up to a cap, so a phone toolbar shows the current page in full.
  itemCurrent: 'flex min-w-0 flex-1 items-center gap-1',
  itemAncestor: 'hidden min-w-0 max-w-[14rem] items-center gap-1 md:flex',
  link: 'truncate rounded-xs px-1 text-link no-underline hover:text-link-hover hover:underline',
  current: 'truncate px-1 font-medium text-fg-secondary',
  text: 'truncate px-1 text-fg-muted',
  separator: 'hidden shrink-0 select-none text-fg-muted md:inline',
});

/** `Outline` — the in-page outline of the current topic. */
export const OUTLINE_RECIPE = Object.freeze({
  root: '',
  label: 'wh-eyebrow',
  list: 'm-0 list-none border-l border-line-subtle p-0',
  item: 'm-0',
  itemLink: [
    '-ml-px block border-l-2 py-[0.3125rem] pr-2 pl-3 text-[0.8438rem] leading-[1.35] no-underline transition-colors',
    'border-l-transparent text-fg-secondary hover:bg-surface-2 hover:text-fg',
    'data-[nested=true]:pl-6',
    'data-[state=active]:border-l-brand-500 data-[state=active]:bg-brand-50 data-[state=active]:font-semibold data-[state=active]:text-link',
  ].join(' '),
});

/** `Pager` — previous and next in reading order, under the topic body. */
export const PAGER_RECIPE = Object.freeze({
  root: 'wh-print-hidden mt-12 flex flex-col gap-3 border-t border-line-subtle pt-6 sm:flex-row',
  card: [
    'group flex min-w-0 flex-1 items-center gap-3 rounded-md border border-line-subtle bg-surface-0 px-4 py-3',
    'no-underline transition-colors hover:border-brand-300 hover:bg-brand-50',
    'data-[part=next]:flex-row-reverse data-[part=next]:text-right',
  ].join(' '),
  icon: 'text-fg-muted transition-colors group-hover:text-link',
  direction: 'wh-eyebrow block !mb-0',
  label: 'block truncate text-[0.9375rem] font-semibold text-link',
  spacer: 'hidden flex-1 sm:block',
});
