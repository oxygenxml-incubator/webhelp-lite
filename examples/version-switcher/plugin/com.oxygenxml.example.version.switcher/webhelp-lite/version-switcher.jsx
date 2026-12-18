/**
 * The documentation of one product, published for several versions side by
 * side: `<root>/3.2/` and `<root>/3.1/`. The header has a version menu and a
 * language menu. A page of an old version shows a banner with a link to the
 * latest version. A topic that the previous version does not have shows a
 * "New in" badge next to its title.
 *
 * Every class that starts with `vs-` has its rule in `version-switcher.css`.
 */

import { useEffect, useRef } from 'react';
import { ElementDefault, useDitaHeadingMeta } from '@oxygenxml/webhelp-lite-core';
import { PartLink, StaticDefault, usePublication, useToc } from '@oxygenxml/webhelp-lite/skin';

/**
 * The published versions, the latest first. Each version is a sibling folder
 * of the site, named by its id. `topics` lists the routes of its topic pages.
 * The list is a constant of the module: a new version needs a change here.
 */
const VERSIONS = [
  {
    id: '3.2',
    topics: [
      'topics/overview.html', 'topics/install.html', 'topics/configure.html', 'topics/shell-completion.html',
      'topics/sync.html', 'topics/diff.html', 'topics/deploy.html', 'topics/status.html',
      'topics/environment-variables.html', 'topics/release-notes.html',
    ],
  },
  {
    id: '3.1',
    topics: [
      'topics/overview.html', 'topics/install.html', 'topics/configure.html',
      'topics/sync.html', 'topics/deploy.html', 'topics/status.html',
      'topics/environment-variables.html', 'topics/release-notes.html',
    ],
  },
];
const LATEST = VERSIONS[0];

const LANGUAGES = [
  { id: 'en', label: 'English', available: true },
  { id: 'de', label: 'Deutsch', available: false },
  { id: 'ja', label: '日本語', available: false },
];

/**
 * The version that the map title names, for example "Atlas CLI 3.2".
 *
 * @returns {{id: string, topics: string[]}|null} The version, or null for a title with no known version.
 */
function useCurrentVersion() {
  const { mapTitle } = usePublication();
  const id = /(\d+(?:\.\d+)+)\s*$/.exec(mapTitle ?? '')?.[1];
  return VERSIONS.find((version) => version.id === id) ?? null;
}

/**
 * The route of the same page in another version. The route leaves the
 * publication to the sibling folder of the version, and `PartLink` writes it
 * relative to the page file. A topic that the other version does not have, and
 * the landing page, go to the landing page of that version.
 *
 * @param {string} currentPath The route of the page, from `useToc()`; `''` on the landing page.
 * @param {{id: string, topics: string[]}} version The target version.
 * @returns {string} The route.
 */
function versionRoute(currentPath, version) {
  return `../${version.id}/${version.topics.includes(currentPath) ? currentPath : ''}`;
}

/**
 * Close a `details` menu on a click outside it and on Escape. The browser
 * keeps the open state, so the render never draws it.
 *
 * @returns {import('react').RefObject<HTMLDetailsElement>} The ref for the `details` element.
 */
function useDismiss() {
  const ref = useRef(null);
  useEffect(() => {
    const close = (event) => {
      const menu = ref.current;
      if (!menu?.open) return;
      if (event.type === 'keydown' ? event.key === 'Escape' : !menu.contains(event.target)) {
        menu.open = false;
        if (event.type === 'keydown') menu.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  return ref;
}

/**
 * The version menu. Each entry is a plain link, so the menu works with no
 * script too.
 *
 * @returns {import('react').ReactElement|null} The menu, or null when the map title names no known version.
 */
function VersionMenu() {
  const current = useCurrentVersion();
  const { currentPath } = useToc();
  const ref = useDismiss();
  if (!current) return null;
  return (
    <details ref={ref} className="vs-menu" data-menu="version">
      <summary className="vs-menu__button hover:bg-surface-chrome-hover" aria-label={`Version ${current.id}. Change the version`}>
        <span className="vs-menu__prefix">Version</span> {current.id}
        <svg className="vs-menu__caret" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" /></svg>
      </summary>
      <ul className="vs-menu__list" aria-label="Versions">
        {VERSIONS.map((version) => (
          <li key={version.id}>
            <PartLink href={versionRoute(currentPath, version)} aria-current={version === current ? 'page' : undefined}>
              <span>{version.id}</span>
              {version === LATEST ? <span className="vs-menu__note">latest</span> : null}
            </PartLink>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * The language menu. The site has one language. The other entries show how a
 * team lists the languages that it adds later.
 *
 * @returns {import('react').ReactElement} The menu.
 */
function LanguageMenu() {
  const ref = useDismiss();
  return (
    <details ref={ref} className="vs-menu vs-menu--small" data-menu="language">
      <summary className="vs-menu__button hover:bg-surface-chrome-hover" aria-label="Language: English. Change the language">
        <svg className="vs-menu__globe" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <path d="M1.75 8h12.5M8 1.75c1.8 1.9 2.6 4 2.6 6.25S9.8 12.35 8 14.25C6.2 12.35 5.4 10.25 5.4 8S6.2 3.65 8 1.75" />
        </svg>
        EN
      </summary>
      <ul className="vs-menu__list" aria-label="Languages">
        {LANGUAGES.map((language) => (
          <li key={language.id} lang={language.id}>
            {language.available ? (
              <span aria-current="true">{language.label}</span>
            ) : (
              <span aria-disabled="true">
                {language.label} <span className="vs-menu__note" lang="en">not available</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * The banner of an old version, with a link to the same page in the latest version.
 *
 * @returns {import('react').ReactElement|null} The banner, or null on the latest version.
 */
function OldVersionBanner() {
  const current = useCurrentVersion();
  const { currentPath } = useToc();
  if (!current || current === LATEST) return null;
  return (
    <div className="vs-banner wh-print-hidden" role="note">
      You are reading the documentation of an old version.{' '}
      <PartLink href={versionRoute(currentPath, LATEST)}>Go to the latest version ({LATEST.id}).</PartLink>
    </div>
  );
}

/**
 * The topic title, with a "New in" badge when the previous version does not
 * have the topic. A section title renders as usual.
 *
 * @param {{children?: import('react').ReactNode}} props The rendered content of the title.
 * @returns {import('react').ReactElement} The title.
 */
function TopicTitle({ children }) {
  const { isRootTopicTitle } = useDitaHeadingMeta();
  const current = useCurrentVersion();
  const { currentPath } = useToc();
  const previous = current ? VERSIONS[VERSIONS.indexOf(current) + 1] : undefined;
  if (!isRootTopicTitle || !previous || previous.topics.includes(currentPath)) return <ElementDefault />;
  return (
    <ElementDefault>
      {children}
      <span className="vs-badge">New in {current.id}</span>
    </ElementDefault>
  );
}

const header = <StaticDefault.Header end={<><VersionMenu /><LanguageMenu /></>} />;

/**
 * The topic page: the menus in the header, and the banner above the topic.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function TopicTemplate() {
  return <StaticDefault.TopicTemplate header={header} beforeTopic={<OldVersionBanner />} />;
}

/**
 * The landing page: the menus in the header, and the banner above the cards.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function LandingTemplate() {
  return <StaticDefault.LandingTemplate header={header} beforeCards={<OldVersionBanner />} />;
}

/**
 * The element selector: the title of a topic can carry the badge.
 *
 * @param {string} elementClass The `@class` value of the element.
 * @returns {import('react').ComponentType|null} The component, or null for the built-in one.
 */
export function elements(elementClass) {
  return elementClass.includes(' topic/title ') ? TopicTitle : null;
}
