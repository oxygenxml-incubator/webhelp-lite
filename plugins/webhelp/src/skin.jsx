/**
 * `@oxygenxml/webhelp-lite/skin` — the default skin of the static site, and
 * what a customization module imports.
 *
 * A customization module comes from another DITA-OT plugin
 * (`./page/tree.jsx`). It exports a `TopicTemplate`, a `LandingTemplate`, or
 * both. A template reads the hook values, composes the parts, and reuses the
 * areas of {@link StaticDefault}:
 *
 * ```jsx
 * <StaticDefault.TopicTemplate footer={<MyFooter />} aside={null} />
 * ```
 *
 * Every area prop takes a React node. `undefined` keeps the default area and
 * `null` removes it. Each default area takes `start` and `end`, so an addition
 * inside an area needs no new template prop. The skin has no search, no
 * export, and no theme picker: the static site runs no service.
 *
 * The part namespaces of the skin connect each `Root` to its hook, so a
 * template writes `<Toc.Root />` with no prop. `Topic.Content` is the rendered
 * content of the topic; a template puts it inside `Topic.Body`.
 */

import {
  Breadcrumb as BreadcrumbParts,
  Outline as OutlineParts,
  PartLink,
  Pager as PagerParts,
  Publication,
  Reading,
  Toc as TocParts,
  Topic as TopicParts,
  markReadingRow,
} from './parts/index.js';
import { useBreadcrumb, useOutline, usePublication, useReadingOrder, useToc, useTopic } from './hooks.jsx';
import { StaticTopicContent } from './page/runtime.jsx';
import { READING_RECIPE } from './parts/recipes.js';

export { useBreadcrumb, useOutline, usePublication, useReadingOrder, useToc, useTopic, useTopicHref } from './hooks.jsx';
export { PartLink, Publication, Reading, markReadingRow, mergeClasses } from './parts/index.js';
export { useNavigate } from './page/host.jsx';

/**
 * The class recipe of the areas of the skin: the header row, the brand, and
 * the footer row. Every colour is a semantic Tailwind name over the design
 * tokens (`skills/webhelp-lite-theme/SKILL.md`). To change an area, pass
 * `className` to it.
 */
export const SKIN_RECIPE = Object.freeze({
  header: 'wh-print-hidden sticky top-0 z-header flex h-header shrink-0 items-center gap-2 bg-surface-chrome px-3 text-fg-chrome md:gap-4 md:px-5',
  headerEnd: 'ml-auto flex shrink-0 items-center gap-1.5',
  railTrigger: 'inline-flex h-9 shrink-0 items-center justify-center rounded-md px-2 text-fg-chrome-muted transition-colors hover:bg-surface-chrome-hover hover:text-fg-chrome lg:hidden',
  brand: 'flex min-w-0 shrink items-center gap-2.5 rounded-md py-1 no-underline',
  brandSquare: 'grid h-7 w-7 shrink-0 place-items-center rounded-md bg-control text-[13px] font-bold text-control-fg shadow-e1',
  brandTitle: 'truncate text-[15px] font-semibold tracking-tight text-fg-chrome',
  footer: 'wh-print-hidden border-t border-line-subtle bg-surface-1 px-4 py-5 text-xs text-fg-muted md:px-6',
  footerRow: 'mx-auto flex max-w-publication flex-col gap-1 sm:flex-row sm:items-center sm:justify-between',
  landing: 'flex flex-col gap-8 py-4',
  cards: 'm-0 list-none p-0',
});

/**
 * The reading recipe of the landing page. Its column has the reading layout
 * but no `wh-topic`, so the DITA content rules do not style the markup that a
 * template puts in the landing areas.
 */
const LANDING_READING_RECIPE = Object.freeze({
  ...READING_RECIPE,
  column: READING_RECIPE.column.replace('wh-topic ', 'wh-landing-column text-fg '),
});

/**
 * A part `Root` that reads its value from a hook.
 *
 * @template TProps
 * @param {import('react').ComponentType<TProps>} Root The part `Root`.
 * @param {() => object} useValue The hook that gives the value.
 * @returns {import('react').FunctionComponent<TProps>} The connected `Root`.
 */
function connect(Root, useValue) {
  return function ConnectedRoot(props) {
    return <Root value={useValue()} {...props} />;
  };
}

/** The `Toc` namespace of the skin. */
export const Toc = { ...TocParts, Root: connect(TocParts.Root, useToc) };

/** The `Breadcrumb` namespace of the skin. */
export const Breadcrumb = { ...BreadcrumbParts, Root: connect(BreadcrumbParts.Root, useBreadcrumb) };

/** The `Outline` namespace of the skin. */
export const Outline = { ...OutlineParts, Root: connect(OutlineParts.Root, useOutline) };

/** The `Pager` namespace of the skin. */
export const Pager = { ...PagerParts, Root: connect(PagerParts.Root, useReadingOrder) };

/** The `Topic` namespace of the skin. */
export const Topic = { ...TopicParts, Root: connect(TopicParts.Root, useTopic), Content: StaticTopicContent };

/**
 * The props of a default area: content that replaces or comes before the
 * default content, content that replaces or comes after it, and the Tailwind
 * classes of the area.
 *
 * @typedef {{start?: import('react').ReactNode, end?: import('react').ReactNode, className?: string}} StaticAreaProps
 */

/**
 * The topic page.
 *
 * @param {{
 *   header?: import('react').ReactNode, bar?: import('react').ReactNode, rail?: import('react').ReactNode,
 *   aside?: import('react').ReactNode, footer?: import('react').ReactNode, pager?: import('react').ReactNode,
 *   beforeTopic?: import('react').ReactNode, afterTopic?: import('react').ReactNode, overlay?: import('react').ReactNode,
 *   renderTocItem?: import('./parts/index.js').TocRenderItem|null,
 *   classNames?: Record<string, string>,
 * }} props The areas the caller replaces, the TOC entry renderer, and the
 *   Tailwind classes per area.
 * @returns {import('react').ReactElement} The page.
 */
function StaticTopicTemplate(props) {
  const toc = useToc();
  const classNames = props.classNames ?? {};
  return (
    <Reading.Root railCloseKey={toc.currentPath} classNames={classNames}>
      <Reading.SkipLink />
      {area(props.header, <StaticHeader className={classNames.header} />)}
      {area(props.bar, <StaticBar className={classNames.bar} />)}
      {area(props.rail, <StaticRail renderItem={props.renderTocItem} className={classNames.rail} />)}
      <Reading.Column className={classNames.column}>
        {props.beforeTopic}
        <Topic.Root className={classNames.topic}>
          <Topic.Status />
          <Topic.Body>
            <Topic.Content />
          </Topic.Body>
        </Topic.Root>
        {props.afterTopic}
        {area(props.pager, <Pager.Root />)}
      </Reading.Column>
      {area(props.aside, <StaticAside className={classNames.aside} />)}
      {area(props.footer, <StaticFooter className={classNames.footer} />)}
      {props.overlay}
    </Reading.Root>
  );
}

/**
 * The landing page: the publication title and one card for each top-level
 * entry of the table of contents.
 *
 * @param {{
 *   header?: import('react').ReactNode, footer?: import('react').ReactNode, title?: import('react').ReactNode,
 *   cards?: import('react').ReactNode, beforeCards?: import('react').ReactNode, afterCards?: import('react').ReactNode,
 *   overlay?: import('react').ReactNode,
 *   classNames?: Record<string, string>,
 * }} props The areas the caller replaces, and the Tailwind classes per area.
 * @returns {import('react').ReactElement} The page.
 */
function StaticLandingTemplate({ header, footer, title, cards, beforeCards = null, afterCards = null, overlay = null, classNames = {} }) {
  const publication = usePublication();
  const entries = useToc().tree.map((entry) => ({ id: entry.id, title: entry.title, href: entry.href, summary: entry.summary }));
  return (
    <Reading.Root classNames={classNames} recipe={LANDING_READING_RECIPE}>
      <Reading.SkipLink />
      {area(header, <StaticHeader className={classNames.header} />)}
      <Reading.Column className={`${SKIN_RECIPE.landing} ${classNames.column || ''}`.trim()}>
        {/* The map title is the only DITA text of the landing page, so only it gets the reading styles. */}
        {area(title, (
          <div className="wh-topic">
            <Publication.Title className={classNames.title}>{publication.mapTitle || 'Contents'}</Publication.Title>
          </div>
        ))}
        {beforeCards}
        {area(cards, <Publication.Cards entries={entries} className={`${SKIN_RECIPE.cards} ${classNames.cards || ''}`.trim()} />)}
        {afterCards}
      </Reading.Column>
      {area(footer, <StaticFooter className={classNames.footer} />)}
      {overlay}
    </Reading.Root>
  );
}

/**
 * The header bar. `start` replaces the drawer control and the publication
 * title; `end` holds content at the end of the bar.
 *
 * @param {StaticAreaProps} props The areas the caller replaces.
 * @returns {import('react').ReactElement} The header.
 */
function StaticHeader({ start = undefined, end = null, className = '' }) {
  const { mapTitle: title, href } = usePublication();
  return (
    <header data-scope="default" data-part="header" className={`${SKIN_RECIPE.header} ${className}`.trim()}>
      {start === undefined ? (
        <>
          <Reading.RailTrigger className={SKIN_RECIPE.railTrigger} />
          <PartLink href={href} className={SKIN_RECIPE.brand} title={title || 'Publication home'}>
            <span aria-hidden className={SKIN_RECIPE.brandSquare}>{(title || 'W').trim().charAt(0).toUpperCase()}</span>
            {title ? <span className={SKIN_RECIPE.brandTitle}>{title}</span> : null}
          </PartLink>
        </>
      ) : start}
      <div className={SKIN_RECIPE.headerEnd}>{end}</div>
    </header>
  );
}

/**
 * The bar under the header. `start` replaces the breadcrumb.
 *
 * @param {StaticAreaProps} props The areas the caller replaces.
 * @returns {import('react').ReactElement} The bar.
 */
function StaticBar({ start = undefined, end = null, className = '' }) {
  return (
    <Reading.Bar className={className}>
      {start === undefined ? <Breadcrumb.Root /> : start}
      {end}
    </Reading.Bar>
  );
}

/**
 * The table of contents rail. `start` and `end` hold content above and below the tree.
 *
 * @param {StaticAreaProps & {renderItem?: import('./parts/index.js').TocRenderItem|null}} props
 *   The areas the caller replaces, and the entry renderer.
 * @returns {import('react').ReactElement} The rail.
 */
function StaticRail({ start = null, end = null, renderItem = null, className = '' }) {
  return (
    <Reading.Rail className={className}>
      {start}
      <Toc.Root renderItem={renderItem} />
      {end}
    </Reading.Rail>
  );
}

/**
 * The right rail, which holds the sections of the topic. A topic with no
 * sections gives the space back to the reading column.
 *
 * @param {StaticAreaProps} props The areas the caller replaces.
 * @returns {import('react').ReactElement} The right rail.
 */
function StaticAside({ start = null, end = null, className = '' }) {
  const reserved = useOutline().headings.length > 0 || Boolean(start) || Boolean(end);
  return (
    <Reading.Aside reserved={reserved} className={className}>
      {start}
      <Outline.Root />
      {end}
    </Reading.Aside>
  );
}

/**
 * The footer. `start` replaces the publication title.
 *
 * @param {StaticAreaProps} props The areas the caller replaces.
 * @returns {import('react').ReactElement} The footer.
 */
function StaticFooter({ start = undefined, end = null, className = '' }) {
  const publication = usePublication();
  return (
    <footer data-scope="default" data-part="footer" className={`${SKIN_RECIPE.footer} ${className}`.trim()}>
      <div className={SKIN_RECIPE.footerRow}>
        {start === undefined ? <p className="m-0">{publication.mapTitle}</p> : start}
        {end}
      </div>
    </footer>
  );
}

// `Reading.Root` cannot see the rail and the right rail through these wrappers.
markReadingRow(StaticRail, 'rail');
markReadingRow(StaticAside, 'aside');

/** The default skin, as one namespace that templates and customizations share. */
export const StaticDefault = {
  TopicTemplate: StaticTopicTemplate,
  LandingTemplate: StaticLandingTemplate,
  Header: StaticHeader,
  Bar: StaticBar,
  Rail: StaticRail,
  Aside: StaticAside,
  Footer: StaticFooter,
};

/**
 * One area of a template: the default when the caller passed nothing, else
 * what the caller passed. `null` removes the area.
 *
 * @param {import('react').ReactNode|undefined} value What the caller passed.
 * @param {import('react').ReactElement} fallback The default area.
 * @returns {import('react').ReactNode} The area.
 */
function area(value, fallback) {
  return value === undefined ? fallback : value;
}
