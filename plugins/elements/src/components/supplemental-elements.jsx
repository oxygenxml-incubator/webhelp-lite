/**
 * Supplemental DITA element renderers for type names that have no `R*`
 * component in the element registry.
 *
 * Component selection asks this lookup for each class token of an element,
 * most specialized first. A type name that is not in this table has no
 * supplemental renderer, so the next class token decides.
 *
 * Spec references (DITA 2.0):
 * - [`<linkpool>`](https://dita-lang.org/2.0/dita/langRef/base/linkpool): linkpool groups links; order is processor-specific.
 * - uiDomain wintitle: window title keyword (docs/dita-schemas/1.3/dtd/technicalContent/dtd/uiDomain.mod)
 * - sw-d varname: variable name keyword (docs/dita-schemas/1.3/dtd/technicalContent/dtd/swDomain.mod)
 *
 * DITA-OT html5 maps wintitle to `<span class="keyword wintitle">` and varname to
 * `<var class="keyword varname">`; this module follows those semantics.
 */

import React from 'react';
import { markDiscardsDitaChildren } from '@oxygenxml/webhelp-lite-core';

import { trimmedPreformattedContent } from '../preformatted.jsx';

/** @typedef {'null'|'transparent'|'keyword-span'|'keyword-var'|'block-div'|'preformatted'|'simple-list'|'simple-list-item'|'list-item'} SupplementalRenderKind */

/** Rendering kind of a DITA keyword with the `html5` class `keyword <tag>`. */
const KEYWORD_SPAN = 'keyword-span';

/**
 * Rendering strategy for supplemental DITA elements.
 *
 * @type {Record<string, SupplementalRenderKind>}
 */
const SUPPLEMENTAL_RENDER_KINDS = {
  // Transparent grouping wrappers (linkpool.md §11: groups links for rendering).
  linkpool: 'transparent',
  conbodydiv: 'transparent',
  refbodydiv: 'transparent',
  delim: 'transparent',
  dita: 'transparent',
  keytext: 'transparent',
  linktitle: 'transparent',

  // GUI / software domain inline keywords (DITA-OT html5 keyword.* classes).
  wintitle: KEYWORD_SPAN,
  oper: KEYWORD_SPAN,
  parmname: KEYWORD_SPAN,
  apiname: KEYWORD_SPAN,
  synph: KEYWORD_SPAN,
  msgph: KEYWORD_SPAN,
  msgnum: KEYWORD_SPAN,
  text: KEYWORD_SPAN,
  'ux-window': KEYWORD_SPAN,
  var: KEYWORD_SPAN,
  'line-through': KEYWORD_SPAN,
  overline: KEYWORD_SPAN,
  tt: KEYWORD_SPAN,
  coderef: KEYWORD_SPAN,
  fragref: KEYWORD_SPAN,
  elementdef: KEYWORD_SPAN,
  featnum: KEYWORD_SPAN,
  perscat: KEYWORD_SPAN,
  perskill: KEYWORD_SPAN,
  platform: KEYWORD_SPAN,
  publishtype: KEYWORD_SPAN,
  reqcond: KEYWORD_SPAN,
  reqconds: KEYWORD_SPAN,
  reqcontp: KEYWORD_SPAN,
  reqpers: KEYWORD_SPAN,
  safecond: KEYWORD_SPAN,
  noconds: KEYWORD_SPAN,
  nosafety: KEYWORD_SPAN,
  nospares: KEYWORD_SPAN,
  nosupeq: KEYWORD_SPAN,
  nosupply: KEYWORD_SPAN,
  spare: KEYWORD_SPAN,
  spares: KEYWORD_SPAN,
  supequi: KEYWORD_SPAN,
  supequip: KEYWORD_SPAN,
  supplies: KEYWORD_SPAN,
  supply: KEYWORD_SPAN,
  esttime: KEYWORD_SPAN,

  // sw-d/varname: variable name in syntax (DITA-OT html5 uses <var class="keyword varname">).
  varname: 'keyword-var',

  // Block structures.
  // Preformatted blocks: `+ topic/pre sw-d/msgblock` and `+ topic/pre ui-d/screen`.
  msgblock: 'preformatted',
  screen: 'preformatted',
  prelreqs: 'block-div',
  closereqs: 'block-div',
  steptroubleshooting: 'block-div',
  mathml: 'block-div',
  'svg-container': 'block-div',
  safety: 'block-div',

  sl: 'simple-list',
  sli: 'simple-list-item',
  sparesli: 'list-item',
  supeqli: 'list-item',
  supplyli: 'list-item',
};

/** Metadata, map, and bookmap elements that never appear in topic HTML output. */
const NULL_ELEMENT_NAMES = new Set([
  'abbrevlist', 'addressdetails', 'administrativearea', 'amendments', 'anchor', 'anchorid',
  'anchorkey', 'anchorref', 'appendices', 'appendix', 'approved', 'audience', 'author', 'authorinformation',
  'bibliolist', 'bookabstract', 'bookchangehistory', 'bookevent', 'bookeventtype', 'bookid', 'booklibrary',
  'booklist', 'booknumber', 'bookowner', 'bookpartno', 'bookrestriction', 'bookrights', 'booktitle',
  'booktitlealt', 'boolean', 'brand', 'category', 'change-completed', 'change-historylist', 'change-item',
  'change-organization', 'change-person', 'change-request-id', 'change-request-reference',
  'change-request-system', 'change-revisionid', 'change-started', 'change-summary', 'colophon', 'completed',
  'component', 'copyrfirst', 'copyrholder', 'copyright', 'copyrlast', 'copyryear', 'country', 'created',
  'critdates', 'data-about', 'day', 'dedication', 'draftintro', 'edited', 'edition', 'exportanchors',
  'figurelist', 'firstname', 'generationidentifier', 'glossarylist', 'index-base', 'index-see',
  'index-see-also', 'index-sort-as', 'indextermref', 'isbn', 'lastname', 'longdescref', 'longquoteref',
  'maintainer', 'mathmlref', 'middlename', 'month', 'namedetails', 'navref', 'no-topic-nesting',
  'organization', 'organizationinfo', 'organizationname', 'organizationnamedetails', 'otherinfo', 'othermeta',
  'permissions', 'postalcode', 'preface', 'printlocation', 'prognum', 'published', 'publisher',
  'publisherinformation', 'revisionid', 'schemeref', 'searchtitle', 'series', 'sort-as', 'source', 'started',
  'subjectdef', 'subjecthead', 'subjectref', 'subjectscheme', 'tested', 'thoroughfare',
  'titlealt', 'topicapply', 'topicset', 'topicsetref', 'trademarklist', 'tutorialinfo', 'unknown', 'url', 'urls',
  'vrm', 'vrmlist', 'year', 'relheader', 'relrow', 'relcolspec', 'relcell', 'reltable',
  'ditavalref', 'ditavalmeta', 'map', 'bookmap', 'topicref', 'topichead', 'topicgroup', 'mapref', 'keydef',
  'chapter', 'frontmatter', 'backmatter', 'notices', 'mainbooktitle', 'prodname', 'required-cleanup',
  // A browser never shows the text of HTML `script` and `style`: a non-DITA element of that name renders
  // nothing, so code does not show as text.
  'script', 'style',
]);

for (const tag of NULL_ELEMENT_NAMES) {
  SUPPLEMENTAL_RENDER_KINDS[tag] = 'null';
}

/**
 * Render nothing — for prolog, map, and other metadata-only DITA elements. No
 * DOM element, so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
const renderNull = markDiscardsDitaChildren(function renderNull() {
  return null;
});

/**
 * Transparent wrapper — children pass through without a DOM node. No DOM
 * element, so `dataLoc` is accepted and ignored.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function renderTransparent({ children }) {
  return <>{children}</>;
}

/**
 * A specialization of `topic/pre`, rendered as `pre.pre.{tag}` as the `html5`
 * transtype writes it, so it gets the code block frame.
 *
 * @param {string} tag DITA element local name used as CSS hook.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent}
 */
function createPreformattedRenderer(tag) {
  /**
   * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
   * @returns {React.ReactElement}
   */
  return function Preformatted({ children, id, dataLoc }) {
    return (
      <pre id={id} className={`pre ${tag}`} data-loc={dataLoc}>
        <span className="pre__text">{trimmedPreformattedContent(children)}</span>
      </pre>
    );
  };
}

/**
 * DITA keyword rendered as span.keyword.{tag} (DITA-OT html5 pattern).
 *
 * @param {string} tag DITA element local name used as CSS hook.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent}
 */
function createKeywordSpanRenderer(tag) {
  /**
   * @param {{ children?: React.ReactNode, dataLoc?: string }} props
   * @returns {React.ReactElement}
   */
  return function KeywordSpan({ children, dataLoc }) {
    return <span className={`keyword ${tag}`} data-loc={dataLoc}>{children}</span>;
  };
}

/**
 * DITA varname keyword rendered as var.keyword.varname (DITA-OT html5).
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function renderVarname({ children, dataLoc }) {
  return <var className="keyword varname" data-loc={dataLoc}>{children}</var>;
}

/**
 * Generic block wrapper for specialized table/procedure structures.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function renderBlockDiv({ children, id, dataLoc }) {
  return <div id={id} className="my-2" data-loc={dataLoc}>{children}</div>;
}

/**
 * Simple list container (topic/sl).
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function renderSimpleList({ children, id, dataLoc }) {
  return <ul id={id} className="ul sl" data-loc={dataLoc}>{children}</ul>;
}

/**
 * Simple list item (topic/sli).
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function renderSimpleListItem({ children, id, dataLoc }) {
  return <li id={id} className="mb-1" data-loc={dataLoc}>{children}</li>;
}

/**
 * Machinery / task list item wrapper.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function renderListItem({ children, id, dataLoc }) {
  return <li id={id} className="mb-1" data-loc={dataLoc}>{children}</li>;
}

/**
 * Build the React component for a supplemental DITA element tag.
 *
 * @param {string} tag DITA element local name.
 * @param {SupplementalRenderKind} kind Rendering strategy of the tag.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent}
 */
function buildSupplementalComponent(tag, kind) {
  switch (kind) {
    case 'null':
      return renderNull;
    case 'transparent':
      return renderTransparent;
    case 'keyword-var':
      return renderVarname;
    case 'block-div':
      return renderBlockDiv;
    case 'preformatted':
      return createPreformattedRenderer(tag);
    case 'simple-list':
      return renderSimpleList;
    case 'simple-list-item':
      return renderSimpleListItem;
    case 'list-item':
      return renderListItem;
    case 'keyword-span':
    default:
      return createKeywordSpanRenderer(tag);
  }
}

/** @type {Map<string, import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent>} */
const supplementalComponentByTag = new Map(
  Object.entries(SUPPLEMENTAL_RENDER_KINDS).map(([tag, kind]) => [tag, buildSupplementalComponent(tag, kind)]),
);

/**
 * Look up the supplemental renderer of a DITA type name. The component
 * registry of `elements` asks it for a type name with no `R*` component.
 *
 * @param {string} typeName DITA type name, for example `wintitle`.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent|null} The renderer, or null.
 */
export function getSupplementalComponent(typeName) {
  return supplementalComponentByTag.get(typeName) || null;
}
