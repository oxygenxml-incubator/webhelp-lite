/**
 * The parts of the page content: `Topic`, `Publication`, and `PartLink`.
 *
 * - `Topic.Body` holds the topic content. `Topic.Status` draws the loading,
 *   error, and not-found states, so a template writes no skeleton.
 *   The element components of the plugins change the topic content
 *   (`docs/architecture/customize-elements.md`).
 * - `Publication` is the landing list: a title and one card for each entry
 *   `{ id, title, href, summary, meta }`.
 * - `PartLink` is the link every part renders for a publication route. It reads
 *   the `RouteLinkContext` port of `core`, so the parts import no router.
 */

import { createContext, createElement, useContext } from 'react';

import { RouteLinkContext } from '@oxygenxml/webhelp-lite-core';

import { Part, createNamespace, createPartStyling, splitStylingProps, useItemContext } from './part.jsx';
import { PUBLICATION_RECIPE, TOPIC_RECIPE } from './recipes.js';

/**
 * Render a publication link through the injected link component.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/types').RouteLinkProps} props Link props,
 *   forwarded to the injected component unchanged.
 * @returns {import('react').ReactElement} The link.
 */
export function PartLink(props) {
  return createElement(useContext(RouteLinkContext), { ...props });
}

// ---------------------------------------------------------------------------
// Topic
// ---------------------------------------------------------------------------

/** @type {import('./part.jsx').PartNamespace<import('./part.jsx').TopicState>} */
const topic = createNamespace('Topic', TOPIC_RECIPE);

/** The messages of the two error states. */
const TOPIC_ERRORS = Object.freeze({
  'not-found': [
    'This topic is not in this publication',
    'The link may be out of date, or the topic may have moved. Pick a topic from the contents.',
  ],
  error: ['This topic did not load', 'Reload the page, or pick another topic from the contents.'],
});

/** Read the topic state of the enclosing `Topic.Root`. */
export const useTopicPartState = topic.useNamespaceState;

/**
 * The topic on screen.
 *
 * @param {import('./part.jsx').RootProps & {value?: import('./part.jsx').TopicState}} props
 *   The topic state, the topic composition, and the root props.
 * @returns {import('react').ReactElement} The topic.
 */
export function TopicRoot(props) {
  return topic.renderRoot(props, { state: props.value?.status, attributes: { 'data-topic-path': props.value?.path || undefined } });
}

/**
 * The title of the topic on screen.
 *
 * @param {{className?: string, children?: import('react').ReactNode}} props Class string and title text.
 * @returns {import('react').ReactElement} The title.
 */
export function TopicTitle({ className = '', children = null, ...rest }) {
  const state = topic.useNamespaceState();
  return (
    <Part scope="topic" part="title" element="h1" className={topic.usePartClass('title', className)} {...rest}>
      {children ?? state.title}
    </Part>
  );
}

/**
 * The topic body.
 *
 * @param {{className?: string, children?: import('react').ReactNode}} props The class string and the topic content.
 * @returns {import('react').ReactElement} The body.
 */
export function TopicBody({ className = '', children, ...rest }) {
  return (
    <Part scope="topic" part="body" element="article" className={topic.usePartClass('body', className)} {...rest}>
      {children}
    </Part>
  );
}

/**
 * The loading, error, and not-found states of the topic.
 *
 * @param {{className?: string, status?: import('./part.jsx').PartStatus|null}} props
 *   Class string, and the status to draw when the caller has no `Topic.Root`.
 * @returns {import('react').ReactElement|null} The state, or null when the topic is ready.
 */
export function TopicStatus({ className = '', status = null, ...rest }) {
  const shown = status ?? topic.useOptionalNamespaceState()?.status ?? 'idle';
  const { usePartClass } = topic;
  const classes = {
    bar: usePartClass('statusBar'),
    heading: usePartClass('statusHeading'),
    errorTitle: usePartClass('errorTitle'),
    errorText: usePartClass('errorText'),
    root: usePartClass('root', className),
    status: usePartClass('status', className),
  };
  if (shown === 'ready') return null;
  const error = TOPIC_ERRORS[shown];
  if (error) {
    return (
      <Part scope="topic" part="status" element="section" state={shown} role="alert" className={classes.root} {...rest}>
        <h1 className={classes.errorTitle}>{error[0]}</h1>
        <p className={classes.errorText}>{error[1]}</p>
      </Part>
    );
  }
  return (
    <Part scope="topic" part="status" element="section" state={shown} aria-busy="true" aria-label="Loading publication content" className={classes.status} {...rest}>
      <div className={classes.heading} />
      {[['w-11/12', 'w-10/12'], ['w-5/6', 'w-4/6']].map((widths) => (
        <div key={widths[0]} className="space-y-2">
          <div className={classes.bar} />
          {widths.map((width) => <div key={width} className={`${classes.bar} ${width}`} />)}
        </div>
      ))}
    </Part>
  );
}

/** The `Topic` namespace. `Topic.Default` continues the element resolution of `core`. */
export const Topic = {
  Root: TopicRoot,
  Title: TopicTitle,
  Body: TopicBody,
  Status: TopicStatus,
  Context: topic.Context,
};

// ---------------------------------------------------------------------------
// Publication
// ---------------------------------------------------------------------------

/**
 * One entry of a landing list. `title`, `summary`, and `meta` are the content
 * of one element each, so a caller may pass a node rather than a string.
 *
 * @typedef {object} PublicationEntry
 * @property {string} id Key of the entry.
 * @property {import('react').ReactNode} title Heading of the card.
 * @property {string|null} [href] Route the card links to.
 * @property {import('react').ReactNode} [summary] Short description.
 * @property {import('react').ReactNode} [meta] Line above the heading.
 */

const publication = createPartStyling('publication', PUBLICATION_RECIPE);

/** @type {import('react').Context<PublicationEntry|undefined>} */
const CardContext = createContext(undefined);

/**
 * Read the entry of the enclosing `Publication.Card`.
 *
 * @returns {PublicationEntry} The entry.
 */
export function usePublicationCard() {
  return useItemContext(CardContext, 'Publication part used outside Publication.Card');
}

/**
 * The heading of a landing page.
 *
 * @param {import('./part.jsx').RootProps} props Class string, title text, and styling props.
 * @returns {import('react').ReactElement} The heading.
 */
export function PublicationTitle({ className = '', children, ...props }) {
  const { styling, rest } = splitStylingProps(props);
  return (
    <publication.StylingProvider {...styling}>
      <PublicationElement part="title" element="h1" className={className} {...rest}>{children}</PublicationElement>
    </publication.StylingProvider>
  );
}

/**
 * The card grid of a landing page.
 *
 * @param {import('./part.jsx').RootProps & {
 *   entries?: PublicationEntry[],
 *   renderCard?: ((entry: PublicationEntry, defaultNode: import('react').ReactNode) => import('react').ReactNode)|null,
 * }} props The entries, the card renderer (it runs inside this render, so it
 *   calls no hook), the card template, and the styling props.
 * @returns {import('react').ReactElement} The grid.
 */
export function PublicationCards({ entries = [], renderCard = null, className = '', children = null, ...props }) {
  const { styling, rest } = splitStylingProps(props);
  const card = children ? <PublicationCard>{children}</PublicationCard> : <PublicationCard />;
  return (
    <publication.StylingProvider {...styling}>
      <PublicationElement part="cards" element="ul" className={className} {...rest}>
        {entries.map((entry) => (
          <li key={entry.id} className="m-0 min-w-0">
            <CardContext.Provider value={entry}>{renderCard ? renderCard(entry, card) : card}</CardContext.Provider>
          </li>
        ))}
      </PublicationElement>
    </publication.StylingProvider>
  );
}

/**
 * One card of the grid.
 *
 * @param {{className?: string, children?: import('react').ReactNode}} props Class string and card content.
 * @returns {import('react').ReactElement} The card.
 */
export function PublicationCard({ className = '', children = null, ...rest }) {
  const entry = usePublicationCard();
  const titleClass = publication.usePartClass('cardTitle');
  const summaryClass = publication.usePartClass('cardSummary');
  const metaClass = publication.usePartClass('cardMeta');
  return (
    <Part
      scope="publication"
      part="card"
      element={entry.href ? PartLink : 'div'}
      href={entry.href || undefined}
      className={publication.usePartClass('card', className)}
      {...rest}
    >
      {children ?? (
        <>
          {entry.meta ? <span className={metaClass}>{entry.meta}</span> : null}
          <span className={titleClass}>{entry.title}</span>
          {entry.summary ? <span className={summaryClass}>{entry.summary}</span> : null}
        </>
      )}
    </Part>
  );
}

/** The `Publication` namespace. */
export const Publication = {
  Title: PublicationTitle,
  Cards: PublicationCards,
  Card: PublicationCard,
};

/**
 * One element of the `Publication` namespace, with the recipe in effect. It
 * renders below the styling provider of its caller.
 *
 * @param {Partial<import('./part.jsx').PartProps> & {part: string}} props The part name and the element props.
 * @returns {import('react').ReactElement} The element.
 */
function PublicationElement({ part, className = '', ...rest }) {
  return <Part scope="publication" part={part} className={publication.usePartClass(part, className)} {...rest} />;
}
