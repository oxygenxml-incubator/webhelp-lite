/**
 * A compact shell for the help that an application shows in a narrow side
 * panel: one slim bar with Back, Forward, Home, Contents, and Open in browser,
 * no footer, no outline, and a landing page that lists the topics by area.
 *
 * Every class that starts with `hp-` has its rule in `help-pane.css`.
 */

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
  useTopicHref,
} from '@oxygenxml/webhelp-lite/skin';

/**
 * The fields of a `useToc()` entry that this module reads
 * (`skills/webhelp-lite-chrome/references/api.md`, "The value of the `Toc` parts").
 *
 * @typedef {object} TocEntry
 * @property {string} id Position of the entry.
 * @property {string} title Navigation title.
 * @property {string|null} href Route of the page.
 * @property {boolean} hasChildren Whether the entry has a group.
 * @property {TocEntry[]} children Entries of the group.
 */

/** The SVG paths of the bar icons, on a 20 × 20 grid. */
const ICONS = {
  back: 'M12.5 4.5 7 10l5.5 5.5',
  forward: 'M7.5 4.5 13 10l-5.5 5.5',
  home: 'M3.5 9.5 10 4l6.5 5.5M5.5 8v7.5h9V8',
  contents: 'M4 5.5h12M4 10h12M4 14.5h8',
  external: 'M11.5 3.5h5v5M16.5 3.5 9.5 10.5M14.5 12v4.5h-11v-11H8',
};

/**
 * The topic page: the help bar, the table of contents (an overlay in the
 * narrow panel, a rail in a wide window), and the topic with its area label.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function TopicTemplate() {
  const topic = useTopic();
  const pageHref = useTopicHref(topic.path);
  return (
    <StaticDefault.TopicTemplate
      header={<HelpBar pageHref={pageHref} topicPage />}
      bar={null}
      rail={<ContentsRail />}
      aside={null}
      pager={null}
      footer={null}
      beforeTopic={<AreaLabel />}
    />
  );
}

/**
 * The landing page: the help bar and the topics grouped by area.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function LandingTemplate() {
  const publication = usePublication();
  return (
    <StaticDefault.LandingTemplate
      header={<HelpBar pageHref={publication.href} />}
      cards={<TopicGroups />}
      footer={null}
      classNames={{ title: 'hp-landing-title' }}
    />
  );
}

/**
 * One 20 px stroke icon.
 *
 * @param {{name: keyof ICONS}} props The name of the icon.
 * @returns {import('react').ReactElement} The icon.
 */
function Icon({ name }) {
  return (
    <svg className="hp-icon" viewBox="0 0 20 20" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/**
 * The slim bar of the help pane. The history buttons call the browser
 * history only in their click handlers, so the render at build time and the
 * hydration draw the same markup.
 *
 * @param {{pageHref: string, topicPage?: boolean}} props The route of the page on screen, and whether it is a topic page. A topic page gets the Contents button and the title of the help, which the landing page shows as its heading.
 * @returns {import('react').ReactElement} The bar.
 */
function HelpBar({ pageHref, topicPage = false }) {
  const publication = usePublication();
  return (
    <header className="hp-bar wh-print-hidden">
      <nav className="hp-bar__group" aria-label="Help navigation">
        <button type="button" className="hp-button" aria-label="Back" title="Back" onClick={() => window.history.back()}>
          <Icon name="back" />
        </button>
        <button type="button" className="hp-button" aria-label="Forward" title="Forward" onClick={() => window.history.forward()}>
          <Icon name="forward" />
        </button>
        <PartLink href={publication.href} className="hp-button" aria-label="Help home" title="Help home">
          <Icon name="home" />
        </PartLink>
      </nav>
      {topicPage ? (
        <Reading.RailTrigger className="hp-button hp-button--label">
          <Icon name="contents" />
          <span>Contents</span>
        </Reading.RailTrigger>
      ) : null}
      <span className="hp-bar__title">{topicPage ? publication.mapTitle : null}</span>
      <PartLink
        href={pageHref}
        target="_blank"
        rel="noopener"
        className="hp-button hp-bar__end"
        aria-label="Open in browser (new window)"
        title="Open in browser"
      >
        <Icon name="external" />
      </PartLink>
    </header>
  );
}

/**
 * The table of contents. `Reading.Rail` draws it as a drawer over the page
 * below 1024 px, with its own title and close button, and as a rail above.
 *
 * @returns {import('react').ReactElement} The rail.
 */
function ContentsRail() {
  const toc = useToc();
  const tree = toc.tree.map((entry) => (entry.hasChildren ? { ...entry, expanded: true } : entry));
  return (
    <Reading.Rail label="Contents">
      <div className="hp-rail">
        <Toc.RootProvider value={{ ...toc, tree }}>
          <Toc.Tree label="Help contents">
            <Toc.ItemLink />
          </Toc.Tree>
        </Toc.RootProvider>
      </div>
    </Reading.Rail>
  );
}
markReadingRow(ContentsRail, 'rail');

/**
 * The area of the topic, above its title.
 *
 * @returns {import('react').ReactElement|null} The label, or null for a topic outside an area.
 */
function AreaLabel() {
  const { trail } = useBreadcrumb();
  if (trail.length < 3) return null;
  return <p className="hp-area">{trail[trail.length - 2].label}</p>;
}

/**
 * The landing list: one short list of topic links for each area of the map.
 *
 * @returns {import('react').ReactElement} The areas.
 */
function TopicGroups() {
  const { tree } = useToc();
  return (
    <div className="hp-groups">
      {tree.map((area) => {
        const headingId = `hp-area-${area.id.replace(/\W/g, '-')}`;
        return (
          <section key={area.id} className="hp-group" aria-labelledby={headingId}>
            <h2 id={headingId} className="hp-group__title">{area.title}</h2>
            <ul className="hp-group__list">
              {(area.hasChildren ? area.children : [area]).filter((entry) => entry.href).map((entry) => (
                <li key={entry.id}>
                  <PartLink href={entry.href}>{entry.title}</PartLink>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
