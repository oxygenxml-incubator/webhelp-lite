import React from 'react';
import { TopicDocumentArticle } from '@oxygenxml/webhelp-lite-core';

import { PartSection } from './sections.jsx';

/**
 * Delegates to {@link TopicDocumentArticle}, forwarding all props including
 * `dataLoc`.
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RTopic(props) {
  return <TopicDocumentArticle {...props} />;
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RConcept(props) {
  return <TopicDocumentArticle {...props} />;
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RTask(props) {
  return <TopicDocumentArticle {...props} />;
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RQatopic(props) {
  return <TopicDocumentArticle {...props} />;
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RGlossentry(props) {
  return <TopicDocumentArticle {...props} />;
}

// ── Troubleshooting topic type ────────────────────────────────────────────────

/**
 * A glossary group is a topic whose child topics are its entries, so each entry
 * title takes the heading level under the group title.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RGlossgroup(props) {
  return <TopicDocumentArticle {...props} />;
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RTroubleshooting(props) {
  return <TopicDocumentArticle {...props} />;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTroublebody({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RCondition({ children, id, dataLoc }) {
  return <PartSection className="condition" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * One cause/remedy pair. A troublebody may hold several of them
 * (`docs/dita-schemas/1.3/dtd/technicalContent/dtd/troubleshooting.mod:94`), so
 * the pair needs a DOM node of its own; without it the sections of two
 * solutions read as one run of prose. The class name follows the DITA-OT html5
 * output (`div class="bodydiv troubleSolution"`).
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTroubleSolution({ children, id, dataLoc }) {
  return <div id={id} className="troubleSolution" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RCause({ children, id, dataLoc }) {
  return <PartSection className="cause" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RRemedy({ children, id, dataLoc }) {
  return <PartSection className="remedy" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * The party who applies a remedy. Its class is `- topic/p
 * troubleshooting/responsibleParty `, so it renders as a paragraph, as the
 * `html5` transtype writes it.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RResponsibleParty({ children, id, dataLoc }) {
  return <p id={id} className="p responsibleParty" data-loc={dataLoc}>{children}</p>;
}

// ── Reference topic type ──────────────────────────────────────────────────────

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicDocumentProps} props
 * @returns {React.ReactElement}
 */
export function RReference(props) {
  return <TopicDocumentArticle {...props} />;
}
