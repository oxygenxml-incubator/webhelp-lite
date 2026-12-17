import React, { createContext, useContext } from 'react';
import {
  DitaClass,
  RTitle,
  RouteLinkContext,
  TitleContext,
  ditaComponentOf,
  extractRenderedDitaTextForTooltip,
  isDitaElementChild,
  isInternalHref,
  topicNodeOf,
  useGeneratedText,
  useLinkUrl,
} from '@oxygenxml/webhelp-lite-core';

import {
  RELATED_LINK_GROUPS,
  holdsOnlyFamilyNavigationLinks,
  isFamilyNavigationRole,
  relatedLinkGroupOf,
  shownPoolLinkAttrs,
} from './related-link-groups.js';

/**
 * @typedef {import('./related-link-groups.js').RelatedLinkGroupKey} RelatedLinkGroupKey
 * @typedef {import('@oxygenxml/webhelp-lite-core/types').DitaElementChild} DitaElementChild
 * @typedef {{ key: string, heading: React.ReactNode, rows: React.ReactNode[] }} RelatedLinksSection
 *   One group of the related links. A null heading means the group has no title.
 */

// The `html5` output writes no heading over child links or over the groups, and
// no title on a broken link, so DITA-OT has no string for them: they are English.
const RELATED_LINKS_HEADING = 'Related links';
const CHILD_TOPICS_HEADING = 'Child topics';
const MISSING_TARGET_TITLE = 'The target of this link is not available';

/**
 * The group a `linkpool` is rendered for. A link of the pool renders only in
 * its own group. Outside a pool the value is null and every link renders.
 *
 * @type {React.Context<RelatedLinkGroupKey|null>}
 */
const RelatedLinkGroupContext = createContext(/** @type {RelatedLinkGroupKey|null} */ (null));

/**
 * The link of a cross reference, a related link, a keyword, or a term.
 *
 * The link resolver port gives the URL. A route of the publication renders
 * through the navigation port. Another URL renders as a plain anchor.
 *
 * @param {{ url: string, title?: string, className?: string, dataLoc?: string, children?: React.ReactNode }} props
 *   The URL, the tooltip, the class, the source location, and the link content.
 * @returns {React.ReactElement} The link.
 */
export function DitaLink({ url, title, className = 'dita-xref', dataLoc, children }) {
  const Link = useContext(RouteLinkContext);
  const Anchor = isInternalHref(url) ? Link : 'a';
  return <Anchor href={url} title={title} className={className} data-loc={dataLoc}>{children}</Anchor>;
}

/**
 * A cross reference. A reference with an empty `@href` has no target: it shows
 * its text in the style of a broken link. With no text, a footnote reference
 * shows a marker, and another reference renders nothing.
 *
 * @param {{ href?: string, title?: string, children?: React.ReactNode, linking?: string, format?: string,
 *   scope?: string, type?: string, dataLoc?: string }} props
 * @returns {React.ReactElement|null}
 */
export function RXref({ href, title, children, linking, format, scope, type, dataLoc }) {
  const { visible, tooltip } = partitionLinkChildren(children);
  const url = useLinkUrl()(href, { format, scope, linking });
  if (isMissingTarget(href)) {
    const text = brokenTextOf(visible, type);
    return text ? <BrokenLinkText dataLoc={dataLoc}>{text}</BrokenLinkText> : null;
  }
  if (!url) return <>{visible}</>;
  return <DitaLink url={url} title={title || tooltip} dataLoc={dataLoc}>{visible}</DitaLink>;
}

/**
 * Related-links container.
 *
 * The DTD allows only `link`, `linklist`, and `linkpool` children
 * ([`<related-links>`](https://dita-lang.org/2.0/dita/langRef/base/related-links)).
 * The links are sorted into the groups of `RELATED_LINK_GROUPS`, each with a
 * heading and a list. A `linkpool` renders once in each group its links fall
 * in, so its `link` children reach the list as `<li>`. Each top-level
 * `linklist` keeps its authored grouping and comes after the groups as a group
 * of its own: its title is the group heading. A `title` that the DTD does not
 * allow here becomes the container label.
 *
 * The container leaves out a child that holds only family navigation links
 * (`related-link-groups.js`). When no group is left, it renders nothing.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement|null}
 */
export function RRelatedLinks({ children, dataLoc }) {
  const headings = useGeneratedText().relatedLinks;
  const { title: hoistedTitle, rest } = hoistTitle(children);
  const items = rest.filter((item) => !holdsOnlyFamilyNavigationLinkNode(item));
  const linklists = items.filter((item) => isDitaElementChild(item) && ditaComponentOf(item) === RLinklist);
  const groups = groupRelatedLinks(items.filter((item) => !linklists.includes(item)));
  /** @type {RelatedLinksSection[]} */
  const sections = RELATED_LINK_GROUPS
    .filter((key) => groups.has(key))
    .map((key) => ({ key, heading: key === 'children' ? CHILD_TOPICS_HEADING : headings[key], rows: groups.get(key) ?? [] }));
  // A linklist with no link, description, or link info is an empty group: no heading, no rule.
  sections.push(...linklists.filter(isDitaElementChild).filter(hasLinklistContent).map(linklistSection));
  if (sections.length === 0) return null;
  // Several groups get one area heading with the size of a section title, and
  // each group a smaller label under it. One group has the heading only.
  const areaTitle = sections.length > 1 ? hoistedTitle ?? RELATED_LINKS_HEADING : null;
  return (
    <nav className="related-links" data-loc={dataLoc}>
      {areaTitle != null ? <h2 className="sectiontitle related-links__title">{areaTitle}</h2> : null}
      {sections.map((section) => {
        const heading = areaTitle == null ? hoistedTitle ?? section.heading ?? headings.information : section.heading;
        return (
          <section key={section.key} className={`related-links__group related-links__group--${section.key}`}>
            {heading != null ? <RelatedLinksHeading nested={areaTitle != null}>{heading}</RelatedLinksHeading> : null}
            <ul className="m-0 list-none p-0">{section.rows}</ul>
          </section>
        );
      })}
    </nav>
  );
}

/**
 * One `linklist` group inside `related-links`.
 *
 * Content model `(title?, desc?, (linklist|link)*, linkinfo?)`
 * ([`<linklist>`](https://dita-lang.org/2.0/dita/langRef/base/linklist)). The
 * group is one `<li>` of the parent list. The title, the description, and the
 * trailing `linkinfo` prose sit outside the inner `<ul>`, so the inner list
 * holds link rows only.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string, hideTitle?: boolean }} props
 * @returns {React.ReactElement}
 */
export function RLinklist({ children, dataLoc, hideTitle }) {
  const { title, desc, links, info } = partitionLinklistChildren(children);
  return (
    <li className="linklist" data-loc={dataLoc}>
      {title && !hideTitle ? <p className="wh-eyebrow linklist__title">{withoutEndColon(title)}</p> : null}
      {desc.length > 0 ? <div className="linklist__desc">{desc}</div> : null}
      {links.length > 0 ? <ul className="linklist__links">{links}</ul> : null}
      {info.length > 0 ? <div className="linklist__info">{info}</div> : null}
    </li>
  );
}

/**
 * One related link: a row with the link, or with the plain text of a link that
 * has no target, and the `<desc>` of the link under it. A family navigation
 * link renders nothing.
 *
 * @param {{ href?: string, title?: string, children?: React.ReactNode, linking?: string, format?: string,
 *   scope?: string, role?: string, type?: string, dataLoc?: string }} props
 * @returns {React.ReactElement|null}
 */
export function RLink({ href, title, children, linking, format, scope, role, type, dataLoc }) {
  const url = useLinkUrl()(href, { format, scope, linking });
  const hidden = useHiddenRelatedLink({ role, type });
  if (hidden) return null;
  const { visible, tooltip, desc } = partitionLinkChildren(children);
  const text = hasVisibleText(visible) ? visible : href;
  // No text and no target: an empty row tells the reader nothing.
  if (!text) return null;
  const missing = isMissingTarget(href);
  return (
    <li className="related-links__row" data-loc={dataLoc}>
      {url && !missing
        ? <DitaLink url={url} title={title || tooltip}>{text}</DitaLink>
        : <RelatedLinkText broken={missing}>{text}</RelatedLinkText>}
      {desc ? <span className="related-links__desc">{desc}</span> : null}
    </li>
  );
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RLinktext({ children, dataLoc }) {
  return <span data-loc={dataLoc}>{children}</span>;
}

/**
 * Prose that follows the links of a `linklist`. `RLinklist` places it after
 * the inner list, so this component adds no DOM node of its own and `dataLoc`
 * is accepted and ignored.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RLinkinfo({ children }) {
  return <>{children}</>;
}

/**
 * A description. In a figure it is `span.figdesc`, as in the `html5` output. A
 * table caption takes its description from `tableCaptionParts`. Inside `<xref>`
 * and `<link>`, the parent takes the `<desc>` child out with
 * `partitionLinkChildren` and shows its text as the HTML `title` tooltip.
 * Elsewhere it renders its children only.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDesc({ children, dataLoc }) {
  const inFigure = useContext(TitleContext) === 'fig';
  return inFigure ? <span className="figdesc" data-loc={dataLoc}>{children}</span> : <>{children}</>;
}

/**
 * @param {{ children?: React.ReactNode, href?: string, format?: string, scope?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RKeyword({ children, href, format, scope, dataLoc }) {
  const url = useLinkUrl()(href, { format, scope });
  if (url) return <DitaLink url={url} dataLoc={dataLoc}>{children}</DitaLink>;
  return <>{children}</>;
}

/**
 * Renders a fragment (no DOM element), so `dataLoc` is accepted and ignored.
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RKeywords({ children }) {
  return <>{children}</>;
}

/**
 * Renders a fragment (no DOM element), so `dataLoc` is accepted and ignored.
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RNavtitle({ children }) {
  return <>{children}</>;
}

/**
 * True for a reference whose target does not exist: an empty `@href`.
 *
 * @param {string|undefined} href Link `@href`.
 * @returns {boolean}
 */
function isMissingTarget(href) {
  return href !== undefined && href.trim() === '';
}

/**
 * The text of a link whose target does not exist, with no anchor.
 *
 * @param {{ children?: React.ReactNode, className?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function BrokenLinkText({ children, className = 'dita-xref', dataLoc }) {
  return <span className={`${className} dita-xref--broken`} title={MISSING_TARGET_TITLE} data-loc={dataLoc}>{children}</span>;
}

/**
 * The text of a link with an empty `@href`. A link to a footnote that has no
 * text of its own shows a marker. Another link has no target to show.
 *
 * @param {React.ReactNode[]} visible Link text.
 * @param {string|undefined} type Link `@type`.
 * @returns {React.ReactNode} The text, or null when the link has none.
 */
function brokenTextOf(visible, type) {
  if (hasVisibleText(visible)) return visible;
  return type === 'fn' ? <sup className="fn-callout">?</sup> : null;
}

/**
 * The text of a related link with no anchor. A link whose target does not
 * exist has the style of a broken cross reference. A link with no target, such
 * as a key with link text and no resource, is plain text, as in a sentence.
 *
 * @param {{ broken: boolean, children?: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
function RelatedLinkText({ broken, children }) {
  return broken
    ? <BrokenLinkText className="related-links__text">{children}</BrokenLinkText>
    : <span className="related-links__text">{children}</span>;
}

/**
 * True for a related link that renders no row: a family navigation link, or a
 * link of a `linkpool` outside the group it is rendered for.
 *
 * @param {{ role?: string, type?: string }} link Link `@role` and `@type`.
 * @returns {boolean}
 */
function useHiddenRelatedLink(link) {
  const groupFilter = useContext(RelatedLinkGroupContext);
  return isFamilyNavigationRole(link.role) || (groupFilter != null && relatedLinkGroupOf(link) !== groupFilter);
}

/**
 * Split the children of a link into the visible content and the `<desc>`
 * child. [`<desc>`](https://dita-lang.org/2.0/dita/langRef/base/desc) on a
 * cross reference or a link "provides a description of the target". A cross
 * reference shows it as hover help. A related link also shows it under the
 * link. With no `<desc>` child, `tooltip` is undefined and the caller uses the
 * authored `title` attribute.
 *
 * @param {React.ReactNode} children
 * @returns {{ visible: React.ReactNode[], tooltip: string|undefined, desc: React.ReactNode }}
 */
function partitionLinkChildren(children) {
  /** @type {React.ReactNode[]} */
  const visible = [];
  /** @type {string|undefined} */
  let tooltip;
  /** @type {React.ReactNode} */
  let desc = null;
  React.Children.forEach(children, (child) => {
    if (tooltip === undefined && isDitaElementChild(child) && ditaComponentOf(child) === RDesc) {
      tooltip = extractRenderedDitaTextForTooltip(child.props.children) || undefined;
      desc = child.props.children;
      return;
    }
    visible.push(child);
  });
  return { visible, tooltip, desc };
}

/**
 * @param {React.ReactNode[]} visible Visible link content.
 * @returns {boolean} True when the content renders an element or text that is not blank.
 */
function hasVisibleText(visible) {
  return visible.some((node) => (typeof node === 'string' ? node.trim() !== '' : node != null && node !== false));
}

/**
 * The heading of one group of the related links area. Alone, it is a section
 * title, so the area reads as the last section of the topic. Under the area
 * title it is a small label (`wh-eyebrow`), so it does not compete with the
 * headings of the body.
 *
 * @param {{ children?: React.ReactNode, nested: boolean }} props `nested` is true under the area title.
 * @returns {React.ReactElement}
 */
function RelatedLinksHeading({ children, nested }) {
  const label = withoutEndColon(children);
  return nested
    ? <h3 className="wh-eyebrow related-links__group-label">{label}</h3>
    : <h2 className="sectiontitle related-links__title">{label}</h2>;
}

/**
 * A heading or a label is not a lead-in to the text after it, so an authored
 * colon at its end ("Related information:") does not show.
 *
 * @param {React.ReactNode} children Rendered title content.
 * @returns {React.ReactNode[]}
 */
function withoutEndColon(children) {
  const parts = React.Children.toArray(children);
  const last = parts.length - 1;
  const text = typeof parts[last] === 'string' ? String(parts[last]).trimEnd() : '';
  if (text.endsWith(':')) {
    parts[last] = text.slice(0, -1).trimEnd();
  }
  return parts;
}

/**
 * Sort the links of the container into their groups. A `linkpool` goes into
 * every group one of its shown links falls in, inside a filter that keeps only
 * the links of that group.
 *
 * @param {React.ReactNode[]} items Container children other than link lists.
 * @returns {Map<RelatedLinkGroupKey, React.ReactNode[]>}
 */
function groupRelatedLinks(items) {
  /** @type {Map<RelatedLinkGroupKey, React.ReactNode[]>} */
  const groups = new Map();
  const add = (/** @type {RelatedLinkGroupKey} */ key, /** @type {React.ReactNode} */ row) => {
    groups.set(key, [...(groups.get(key) ?? []), row]);
  };
  items.forEach((item, index) => {
    const node = topicNodeOf(item);
    if (node && DitaClass.of(node).hasToken('topic/linkpool')) {
      for (const key of new Set(shownPoolLinkAttrs(node).map(relatedLinkGroupOf))) {
        add(key, <RelatedLinkGroupContext.Provider key={`pool-${index}`} value={key}>{item}</RelatedLinkGroupContext.Provider>);
      }
      return;
    }
    add(relatedLinkGroupOf(node?.attrs), item);
  });
  return groups;
}

/**
 * Whether a child of the related links holds only family navigation links.
 *
 * @param {React.ReactNode} child A rendered child.
 * @returns {boolean}
 */
function holdsOnlyFamilyNavigationLinkNode(child) {
  const node = topicNodeOf(child);
  return Boolean(node && holdsOnlyFamilyNavigationLinks(node));
}

/**
 * True for the whitespace between two DITA elements. Such a text node inside a
 * `<ul>` is not valid HTML.
 *
 * @param {React.ReactNode} node
 * @returns {boolean}
 */
function isBlankTextNode(node) {
  return typeof node === 'string' && node.trim() === '';
}

/**
 * Split `linklist` children into the title, the description, the link rows,
 * and the trailing `linkinfo` prose.
 *
 * `title`, `desc`, and `linkinfo` keep their component type through the topic
 * tree walk (they are in `DIRECT_RENDER_TAGS`). Every other child is a link row.
 *
 * @param {React.ReactNode} children Linklist children.
 * @returns {{ title: React.ReactNode|null, desc: React.ReactNode[], links: React.ReactNode[], info: React.ReactNode[] }}
 */
function partitionLinklistChildren(children) {
  const { title, rest } = hoistTitle(children);
  const isDesc = (/** @type {React.ReactNode} */ child) => isDitaElementChild(child) && ditaComponentOf(child) === RDesc;
  const isInfo = (/** @type {React.ReactNode} */ child) => isDitaElementChild(child) && ditaComponentOf(child) === RLinkinfo;
  return {
    title,
    desc: rest.filter(isDesc),
    links: rest.filter((child) => !isDesc(child) && !isInfo(child)),
    info: rest.filter(isInfo),
  };
}

/**
 * Take the content of the first `title` child out of a child list, and drop
 * blank text.
 *
 * @param {React.ReactNode} children Container children.
 * @returns {{ title: React.ReactNode|null, rest: React.ReactNode[] }} The title content, or null, and the
 *   other children in order.
 */
function hoistTitle(children) {
  /** @type {React.ReactNode|null} */
  let title = null;
  /** @type {React.ReactNode[]} */
  const rest = [];
  // `toArray` keys every node, so the lists built from `rest` stay stable React lists.
  for (const child of React.Children.toArray(children).filter((node) => !isBlankTextNode(node))) {
    if (title == null && isDitaElementChild(child) && ditaComponentOf(child) === RTitle) {
      title = child.props.children;
    } else {
      rest.push(child);
    }
  }
  return { title, rest };
}

/**
 * @param {DitaElementChild} linklist The rendered linklist.
 * @returns {boolean} True when the linklist holds more than a title.
 */
function hasLinklistContent(linklist) {
  const { desc, links, info } = partitionLinklistChildren(linklist.props.children);
  return desc.length + links.length + info.length > 0;
}

/**
 * A top-level `linklist` as a group of the container. Its title is the group
 * heading, so the list does not print it again.
 *
 * @param {DitaElementChild} linklist The rendered linklist.
 * @param {number} index Position among the top-level linklists.
 * @returns {RelatedLinksSection}
 */
function linklistSection(linklist, index) {
  return {
    key: `linklist-${index}`,
    heading: partitionLinklistChildren(linklist.props.children).title,
    rows: [React.cloneElement(linklist, { hideTitle: true })],
  };
}
