import React from 'react';

import { nullDitaRenderer } from '@oxygenxml/webhelp-lite-core';

/**
 * Metadata, map, and bookmap elements below render nothing (they never appear
 * in topic HTML output) or render a fragment transparently. None of them has a
 * DOM element to carry an attribute, so each accepts an optional `dataLoc`
 * prop and ignores it.
 */

/** @returns {null} */
export const RDraftComment = nullDitaRenderer('RDraftComment');
/** @returns {null} */
export const RIndexterm = nullDitaRenderer('RIndexterm');
/** @returns {null} */
export const RData = nullDitaRenderer('RData');
/** @returns {null} */
export const RProlog = nullDitaRenderer('RProlog');
/** @returns {null} */
export const RMetadata = nullDitaRenderer('RMetadata');
/** @returns {null} */
export const RTopicmeta = nullDitaRenderer('RTopicmeta');
/** @returns {null} */
export const RProdinfo = nullDitaRenderer('RProdinfo');
/** @returns {null} */
export const RBookmeta = nullDitaRenderer('RBookmeta');
/** @returns {null} */
export const RTitlealts = nullDitaRenderer('RTitlealts');
/** @returns {null} */
export const RIndexlist = nullDitaRenderer('RIndexlist');

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RBooklists({ children }) {
  return <>{children}</>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RToc({ children }) {
  return <>{children}</>;
}

/** @returns {null} */
export const RMap = nullDitaRenderer('RMap');
/** @returns {null} */
export const RBookmap = nullDitaRenderer('RBookmap');
/** @returns {null} */
export const RTopicref = nullDitaRenderer('RTopicref');
/** @returns {null} */
export const RTopichead = nullDitaRenderer('RTopichead');
/** @returns {null} */
export const RTopicgroup = nullDitaRenderer('RTopicgroup');
/** @returns {null} */
export const RMapref = nullDitaRenderer('RMapref');
/** @returns {null} */
export const RKeydef = nullDitaRenderer('RKeydef');
/** @returns {null} */
export const RChapter = nullDitaRenderer('RChapter');
/** @returns {null} */
export const RFrontmatter = nullDitaRenderer('RFrontmatter');
/** @returns {null} */
export const RBackmatter = nullDitaRenderer('RBackmatter');
/** @returns {null} */
export const RNotices = nullDitaRenderer('RNotices');
/** @returns {null} */
export const RBooktitle = nullDitaRenderer('RBooktitle');
/** @returns {null} */
export const RMainbooktitle = nullDitaRenderer('RMainbooktitle');
/** @returns {null} */
export const RBooktitlealt = nullDitaRenderer('RBooktitlealt');
/** @returns {null} */
export const RProdname = nullDitaRenderer('RProdname');
/** @returns {null} */
export const RSubjectScheme = nullDitaRenderer('RSubjectScheme');
/** @returns {null} */
export const RSubjectdef = nullDitaRenderer('RSubjectdef');
/** @returns {null} */
export const RSubjectHead = nullDitaRenderer('RSubjectHead');
/** @returns {null} */
export const RSubjectHeadMeta = nullDitaRenderer('RSubjectHeadMeta');
/** @returns {null} */
export const RSubjectref = nullDitaRenderer('RSubjectref');
