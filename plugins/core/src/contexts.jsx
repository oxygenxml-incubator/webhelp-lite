/**
 * The render contexts: the position of the topic in the publication, and the
 * state that a DITA element component gives to its descendants.
 *
 * `TopicFrame` fills the position contexts. The element components fill the
 * others.
 */

import { createContext, useContext } from 'react';

/**
 * The topic on screen.
 *
 * @typedef {object} TopicResolution
 * @property {string} [topicPath] Path of the topic file, relative to the root
 *   of the publication. A link resolves against it.
 */

/** @type {import('react').Context<TopicResolution|null>} The topic on screen, or null. */
export const TopicResolutionContext = createContext(null);

/**
 * @type {import('react').Context<import('./types.js').TopicRouteResolverPort|null>}
 *   The route table that a link asks for its target, or null.
 */
export const TopicRouteResolverContext = createContext(null);

/** Route of the topic directory, for relative links, for example `topics`. */
export const TopicBaseContext = createContext('');

/** Address base of the images of the topic. The resource resolver port resolves against it. */
export const ImageBaseContext = createContext('');

/**
 * @type {import('react').Context<string|null>} Address base of the raw content
 *   of the publication, or null. The render security policy trusts it.
 */
export const RawContentBaseContext = createContext(null);

/**
 * @type {import('react').Context<string|null>} The role of a `topic/title`:
 *   `topic`, `section`, or `fig`.
 */
export const TitleContext = createContext(null);

/** Nesting depth of the topics: 0 outside a topic, 1 in a root topic, 2 in a nested topic. */
export const TopicDepthContext = createContext(0);

/**
 * The levels that a title that is not a topic title sits under the section
 * titles of its topic. A syntax diagram and its parts put their titles under
 * the title of the section that holds them.
 */
export const HeadingOffsetContext = createContext(0);

/**
 * @type {import('react').Context<number|null>} The number of the figure whose
 *   title renders. The numbering plan assigns it (`numbering.jsx`).
 */
export const FigureNumberContext = createContext(null);

/**
 * @type {import('react').Context<import('react').ReactNode>} The rendered
 *   `desc` of the figure whose title renders. The `html5` transtype writes it in
 *   the caption, after the title (`place-fig-lbl` of `topic.xsl`).
 */
export const FigureDescContext = createContext(/** @type {import('react').ReactNode} */ (null));

/** Whether a `stentry` renders as `th` (`head`) or `td` (`body`). */
export const SimpletableCellContext = createContext('body');

/**
 * True only in the wrapper of `glossAlt`, so `glossAcronym` renders as a
 * section title (DITA-OT `h2`) there, and inline in a paragraph.
 */
export const GlossAltHeadingContext = createContext(false);

/** True in a `syntaxdiagram`: `RSep` then matches DITA-OT `kbd.ph.sep`. */
export const SyntaxdiagramModeContext = createContext(false);

/**
 * The heading level and the title role of one `topic/title`. A customization
 * component that replaces `topic/title` reads it to pick the heading tag of
 * the built-in component, or to mark only the title of the topic of the page.
 *
 * @returns {{ titleContext: string|null, headingLevel: number, isRootTopicTitle: boolean }}
 *   The title role, the HTML heading level from 1 to 6, and whether the title
 *   is the title of a root topic of the page: not a section title and not the
 *   title of a nested topic.
 */
export function useDitaHeadingMeta() {
  const titleContext = useContext(TitleContext);
  const topicDepth = useContext(TopicDepthContext);
  const headingLevel = Math.min(Math.max(topicDepth + 1, 1), 6);
  // The article of a root topic raises the depth from 0 to 1 for its title.
  return { titleContext, headingLevel, isRootTopicTitle: titleContext === 'topic' && topicDepth === 1 };
}

/**
 * Set the title role of the `topic/title` elements below.
 *
 * @param {{ value: string|null, children: import('react').ReactNode }} props The role and the subtree.
 * @returns {import('react').ReactElement} The provider.
 */
export function DitaTitleScope({ value, children }) {
  return <TitleContext.Provider value={value}>{children}</TitleContext.Provider>;
}
