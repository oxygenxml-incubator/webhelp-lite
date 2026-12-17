/**
 * The pages of the Oxygen Content Fusion manual as a developer documentation
 * site: a light header with a wordmark and a search field, a grouped table of
 * contents, a reading column with a section label above the title, the
 * "On this page" outline, and code blocks with a title bar and a Copy button.
 *
 * Every class that starts with `cfm-` has its rule in `docs-site.css`.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ElementDefault, extractNodeText, useDitaElement } from '@oxygenxml/webhelp-lite-core';
import {
  PartLink,
  Reading,
  StaticDefault,
  Toc,
  markReadingRow,
  useBreadcrumb,
  usePublication,
  useToc,
  useTopic,
} from '@oxygenxml/webhelp-lite/skin';

/**
 * The fields of a `useToc()` entry that this module reads
 * (`skills/webhelp-lite-chrome/references/api.md`, "The value of the `Toc` parts").
 *
 * @typedef {object} TocEntry
 * @property {string} id Position of the entry.
 * @property {string} title Navigation title.
 * @property {string|null} href Route of the page. A topic head has the route of its first page.
 * @property {number} depth Zero for a root entry.
 * @property {boolean} hasChildren Whether the entry has a group.
 * @property {boolean} expanded Whether the group is open.
 * @property {TocEntry[]} children Entries of the group.
 */

const PRODUCT_URL = 'https://www.oxygenxml.com/content_fusion.html';
const APP_URL = 'https://fusion.oxygenxml.com/';

/**
 * The topic page: the docs header, the grouped table of contents, and the
 * reading column with the section label and the feedback question.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function TopicTemplate() {
  return (
    <StaticDefault.TopicTemplate
      header={<DocsHeader withRailTrigger />}
      bar={null}
      rail={<GroupedRail />}
      beforeTopic={<SectionLabel />}
      afterTopic={<Feedback />}
      footer={<DocsFooter />}
    />
  );
}

/**
 * The landing page: the docs header, an introduction above the cards, and the
 * footer.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function LandingTemplate() {
  return (
    <StaticDefault.LandingTemplate
      header={<DocsHeader />}
      beforeCards={<Hero />}
      footer={<DocsFooter />}
    />
  );
}

/**
 * The element selector: a code block renders in a window with a Copy button.
 *
 * @param {string} elementClass The `@class` value of the element.
 * @returns {import('react').ComponentType|null} The component, or null for the built-in one.
 */
export function elements(elementClass) {
  return elementClass.includes(' pr-d/codeblock ') ? CodeWindow : null;
}

/**
 * The light header bar. On a topic page it also has the button that opens
 * the table of contents on a small screen.
 *
 * @param {{withRailTrigger?: boolean}} props Whether to draw the drawer button.
 * @returns {import('react').ReactElement} The header.
 */
function DocsHeader({ withRailTrigger = false }) {
  const publication = usePublication();
  return (
    <header className="cfm-header wh-print-hidden">
      {withRailTrigger ? <Reading.RailTrigger className="text-fg-muted hover:bg-surface-2" /> : null}
      <PartLink href={publication.href} className="cfm-wordmark" aria-label={`${publication.mapTitle} home`}>
        <span className="cfm-wordmark__oxygen">Oxygen</span>
        <span className="cfm-wordmark__product">Content Fusion</span>
        <span className="cfm-wordmark__docs">Docs</span>
      </PartLink>
      <SearchBox />
      <nav className="cfm-header__links" aria-label="Product">
        <a href={PRODUCT_URL}>Product</a>
        <a href={APP_URL} className="cfm-button">Open Content Fusion</a>
      </nav>
    </header>
  );
}

/**
 * Each page of the table of contents once, with the title of its group.
 *
 * @param {TocEntry[]} tree The entries of `useToc().tree`.
 * @returns {Array<{id: string, title: string, href: string, group: string}>} The pages, in reading order.
 */
function searchEntries(tree) {
  const seen = new Set();
  const out = [];
  const visit = (entries, group) => {
    for (const entry of entries) {
      if (entry.href && !entry.hasChildren && !seen.has(entry.href)) {
        seen.add(entry.href);
        out.push({ id: entry.id, title: entry.title, href: entry.href, group });
      }
      visit(entry.children ?? [], entry.depth === 0 ? entry.title : group);
    }
  };
  visit(tree, '');
  return out;
}

/**
 * The site has no search index, so the field finds pages by title only.
 * The results stay empty until the reader types, so the render at build time
 * and the hydration draw the same markup.
 *
 * @returns {import('react').ReactElement} The search field and its results.
 */
function SearchBox() {
  const { tree } = useToc();
  const entries = useMemo(() => searchEntries(tree), [tree]);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const onKey = (event) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
      if ((event.key === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = words.length
    ? entries.filter((entry) => words.every((word) => `${entry.title} ${entry.group}`.toLowerCase().includes(word))).slice(0, 8)
    : [];

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((index) => (results.length ? (index + step + results.length) % results.length : 0));
    } else if (event.key === 'Enter' && results.length) {
      event.preventDefault();
      listRef.current?.querySelectorAll('a')[active]?.click();
    } else if (event.key === 'Escape') {
      setQuery('');
      event.currentTarget.blur();
    }
  };

  return (
    <div className="cfm-search" role="search">
      <svg className="cfm-search__icon" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="5.5" />
        <path d="M13 13l4 4" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        className="cfm-search__input"
        placeholder="Search the manual"
        aria-label="Search the manual by page title"
        aria-controls="cfm-search-results"
        aria-expanded={results.length > 0}
        value={query}
        onChange={(event) => { setQuery(event.target.value); setActive(0); }}
        onKeyDown={onKeyDown}
      />
      <kbd className="cfm-search__key" aria-hidden="true">Ctrl K</kbd>
      {words.length ? (
        // mousedown would blur the field before the click reaches the link.
        <ul id="cfm-search-results" ref={listRef} className="cfm-search__results" onMouseDown={(event) => event.preventDefault()}>
          {results.length ? results.map((entry, index) => (
            <li key={entry.id} data-active={index === active ? 'true' : undefined}>
              <PartLink href={entry.href}>
                <span className="cfm-search__group">{entry.group}</span>
                <span className="cfm-search__title">{entry.title}</span>
              </PartLink>
            </li>
          )) : <li className="cfm-search__empty">No page title matches “{query.trim()}”.</li>}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * The first level of the map holds topic heads, so the rail shows them as
 * open group labels with their pages under them. Reading.Rail draws the
 * drawer header and its close button on a small screen.
 *
 * @returns {import('react').ReactElement} The rail.
 */
function GroupedRail() {
  const toc = useToc();
  const tree = toc.tree.map((entry) => (entry.hasChildren ? { ...entry, expanded: true } : entry));
  return (
    <Reading.Rail>
      <div className="cfm-rail">
        <Toc.RootProvider value={{ ...toc, tree }}>
          <Toc.Tree label="Manual contents">
            <Toc.ItemLink />
          </Toc.Tree>
        </Toc.RootProvider>
      </div>
    </Reading.Rail>
  );
}
markReadingRow(GroupedRail, 'rail');

/**
 * The title of the group of the topic, above the topic title.
 *
 * @returns {import('react').ReactElement|null} The label, or null for a topic outside a group.
 */
function SectionLabel() {
  const { trail } = useBreadcrumb();
  if (trail.length < 3) return null;
  return <div className="cfm-section-label">{trail[trail.length - 2].label}</div>;
}

/**
 * The question "Was this page helpful?" under the topic.
 *
 * @returns {import('react').ReactElement} The question, or the thanks after an answer.
 */
function Feedback() {
  const topic = useTopic();
  const [answer, setAnswer] = useState(null);
  return (
    <div className="cfm-feedback wh-print-hidden">
      {answer ? (
        <p role="status">Thank you. Your answer about “{topic.title}” helps us improve the manual.</p>
      ) : (
        <>
          <span>Was this page helpful?</span>
          <button type="button" onClick={() => setAnswer('yes')}>Yes</button>
          <button type="button" onClick={() => setAnswer('no')}>No</button>
        </>
      )}
    </div>
  );
}

/**
 * The dark footer.
 *
 * @returns {import('react').ReactElement} The footer.
 */
function DocsFooter() {
  const publication = usePublication();
  return (
    <footer className="cfm-footer wh-print-hidden">
      <div className="cfm-footer__inner">
        <span className="cfm-footer__brand">{publication.mapTitle}</span>
        <span>An example customization of WebHelp Lite. Not an official Oxygen document.</span>
        <a href="https://www.oxygenxml.com/">oxygenxml.com</a>
      </div>
    </footer>
  );
}

/**
 * The introduction of the landing page, with a link to the first page.
 *
 * @returns {import('react').ReactElement} The introduction.
 */
function Hero() {
  const { tree } = useToc();
  const first = searchEntries(tree)[0];
  return (
    <section className="cfm-hero">
      <div className="cfm-section-label">Product manual</div>
      <p className="cfm-hero__lede">
        Review DITA content with subject-matter experts in the browser, and merge the accepted changes back into Git.
      </p>
      {first ? <PartLink href={first.href} className="cfm-button">Start with {first.title}</PartLink> : null}
    </section>
  );
}

/**
 * A code block in a window with the language name and a Copy button.
 *
 * @returns {import('react').ReactElement} The window around the built-in code block.
 */
function CodeWindow() {
  const { node } = useDitaElement();
  const [copied, setCopied] = useState(false);
  const language = (node.attrs.outputclass ?? '').split(' ').find((name) => name.startsWith('language-'))?.slice(9) ?? 'text';
  const copy = async () => {
    await navigator.clipboard?.writeText(extractNodeText(node));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="cfm-code">
      <div className="cfm-code__bar">
        <span className="cfm-code__lang">{language}</span>
        <button type="button" className="cfm-code__copy" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <ElementDefault />
    </div>
  );
}
