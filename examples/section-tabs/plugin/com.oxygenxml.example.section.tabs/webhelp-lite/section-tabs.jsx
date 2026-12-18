/**
 * Section tabs for a large documentation site. Each top-level entry of the
 * map is a section: the header shows one tab for each section, the rail shows
 * only the entries of the current section, and the landing page shows one
 * card for each section.
 *
 * Every class that starts with `st-` has its rule in `section-tabs.css`.
 */

import { useEffect, useRef } from 'react';
import {
  PartLink,
  Reading,
  StaticDefault,
  Toc,
  markReadingRow,
  usePublication,
  useToc,
} from '@oxygenxml/webhelp-lite/skin';

/**
 * The fields of a `useToc()` entry that this module reads
 * (`skills/webhelp-lite-chrome/references/api.md`, "The value of the `Toc` parts").
 *
 * @typedef {object} TocEntry
 * @property {string} id Position of the entry.
 * @property {string} title Navigation title.
 * @property {string|null} href Route of the page. A topic head has the route of its first page.
 * @property {string|null} topicPath Topic file, or null for a topic head.
 * @property {string|null} summary The short description in the map, or of the topic.
 * @property {number} depth Zero for a root entry.
 * @property {boolean} current Whether the entry is the topic on screen.
 * @property {boolean} hasCurrentDescendant Whether the topic on screen is below the entry.
 * @property {TocEntry[]} children Entries of the group.
 */

const PREVIEW_COUNT = 3;

/**
 * The section of the topic on screen.
 *
 * @param {TocEntry[]} tree The root entries.
 * @returns {TocEntry|null} The root entry above the topic, or null on the landing page.
 */
function currentSection(tree) {
  return tree.find((entry) => entry.current || entry.hasCurrentDescendant) ?? null;
}

/**
 * The entries of a section one level up, so the rail draws them as root entries.
 *
 * @param {TocEntry[]} entries The entries of one level.
 * @returns {TocEntry[]} Copies with `depth` one less.
 */
function liftOneLevel(entries) {
  return entries.map((entry) => ({ ...entry, depth: entry.depth - 1, children: liftOneLevel(entry.children ?? []) }));
}

/**
 * The topic pages of a section, in reading order.
 *
 * @param {TocEntry} section A root entry.
 * @returns {TocEntry[]} Each entry below the section that is a topic page.
 */
function sectionTopics(section) {
  const out = [];
  const visit = (entries) => {
    for (const entry of entries) {
      if (entry.topicPath && entry.href) out.push(entry);
      visit(entry.children ?? []);
    }
  };
  visit(section.children ?? []);
  return out;
}

/**
 * The topic page: the header with the tabs, and the rail of the current section.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function TopicTemplate() {
  return <StaticDefault.TopicTemplate header={<SiteHeader withRailTrigger />} rail={<SectionRail />} />;
}

/**
 * The landing page: the header with the tabs, and one card for each section.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function LandingTemplate() {
  return <StaticDefault.LandingTemplate header={<SiteHeader />} beforeCards={<Lede />} cards={<SectionCards />} />;
}

/**
 * The header: the drawer button on a topic page, the wordmark, and the tabs.
 *
 * @param {{withRailTrigger?: boolean}} props Whether to draw the drawer button.
 * @returns {import('react').ReactElement} The header.
 */
function SiteHeader({ withRailTrigger = false }) {
  const publication = usePublication();
  return (
    <header className="st-header wh-print-hidden">
      <div className="st-header__brand">
        {withRailTrigger ? <Reading.RailTrigger className="text-fg-muted hover:bg-surface-2" /> : null}
        <PartLink href={publication.href} className="st-wordmark" aria-label={`${publication.mapTitle} home`}>
          <span className="st-wordmark__mark" aria-hidden="true">P</span>
          Paybridge <span className="st-wordmark__docs">Docs</span>
        </PartLink>
      </div>
      <SectionTabs />
    </header>
  );
}

/**
 * One link for each section. The tab of the current section has `aria-current`.
 * On a small screen the row scrolls, and an effect brings the current tab into view.
 *
 * @returns {import('react').ReactElement} The tabs.
 */
function SectionTabs() {
  const { tree } = useToc();
  const section = currentSection(tree);
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector('[aria-current]');
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    // scrollIntoView could also scroll the page, so move only the row.
    list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, []);

  return (
    <nav className="st-tabs" aria-label="Sections">
      <ul ref={listRef} className="st-tabs__list">
        {tree.filter((entry) => entry.href).map((entry) => (
          <li key={entry.id}>
            <PartLink href={entry.href} className="st-tabs__tab" aria-current={entry === section ? 'true' : undefined}>
              {entry.title}
            </PartLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The table of contents of the current section only. The entries move one
 * level up, and the other fields of the value stay, so the tree keyboard and
 * the links keep working.
 *
 * @returns {import('react').ReactElement} The rail.
 */
function SectionRail() {
  const toc = useToc();
  const section = currentSection(toc.tree);
  const tree = section ? liftOneLevel(section.children ?? []) : toc.tree;
  const title = section?.title ?? 'Table of contents';
  return (
    <Reading.Rail label={title}>
      <p className="st-rail__title" aria-hidden="true">{title}</p>
      <Toc.RootProvider value={{ ...toc, tree }}>
        <Toc.Tree label={`${title} topics`}>
          <Toc.ItemIndicator />
          <Toc.ItemLink />
        </Toc.Tree>
      </Toc.RootProvider>
    </Reading.Rail>
  );
}
markReadingRow(SectionRail, 'rail');

/**
 * The introduction above the section cards.
 *
 * @returns {import('react').ReactElement} The introduction.
 */
function Lede() {
  return (
    <p className="st-lede">
      Accept card and bank payments with one REST API. Choose a section to start.
    </p>
  );
}

/**
 * One card for each section: the title, a summary, and the first topics.
 *
 * @returns {import('react').ReactElement} The cards.
 */
function SectionCards() {
  const { tree } = useToc();
  return (
    <ul className="st-cards">
      {tree.filter((entry) => entry.href).map((section) => {
        const topics = sectionTopics(section);
        return (
          <li key={section.id} className="st-card">
            <h2 className="st-card__title">
              <PartLink href={section.href}>{section.title}</PartLink>
            </h2>
            {section.summary ? <p className="st-card__summary">{section.summary}</p> : null}
            <ul className="st-card__topics" aria-label={`First topics of ${section.title}`}>
              {topics.slice(0, PREVIEW_COUNT).map((topic) => (
                <li key={topic.id}><PartLink href={topic.href}>{topic.title}</PartLink></li>
              ))}
            </ul>
            <PartLink href={section.href} className="st-card__more">
              Open {section.title} ({topics.length} topics)
            </PartLink>
          </li>
        );
      })}
    </ul>
  );
}
