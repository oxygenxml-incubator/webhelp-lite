/**
 * Built-in **template components** that render documentation structure.
 *
 * Every component reads by name only the attributes its schema table declares
 * and decides the DOM attribute itself. No component spreads an attribute map
 * onto a DOM element, builds a computed DOM attribute name, or uses
 * `dangerouslySetInnerHTML`. Those three rules are what keep `srcdoc`,
 * `formaction`, and every `on*` name unreachable from an untrusted descriptor.
 * See `docs/architecture/customize-elements.md`.
 *
 * Media, link, and foreign-vocabulary components live in
 * {@link module:template-media-components}.
 */

import { createElement } from 'react';

import {
  renderTemplateMediaComponent, resolveResource, safeNavigationUrl, TEMPLATE_MEDIA_COMPONENTS,
} from './template-media-components.jsx';
import { templateClassName } from '../lib/template-class.js';
import { TemplateCodeGroup, TemplateTab, TemplateTabs } from './template-documentation-components.jsx';
import {
  renderTemplateInteractiveComponent, TEMPLATE_INTERACTIVE_COMPONENTS,
} from './template-interactive-components.jsx';
import { bool, enumValue, integer, optionalText, text } from '../lib/template-values.js';
import { TopicElementId } from '@oxygenxml/webhelp-lite-core';

/** @typedef {import('../lib/types.js').BindingValues} BindingValues */
/** @typedef {import('../lib/types.js').TemplateComponentContext} TemplateComponentContext */
/** @typedef {import('../lib/types.js').TemplateSharedProps} TemplateSharedProps */

/** Components that render one HTML tag and their children, with shared props only. */
const PLAIN_TAGS = new Map([
  ['Paragraph', 'p'], ['Pre', 'pre'], ['ListItem', 'li'],
  ['DefinitionList', 'dl'], ['DefinitionEntry', 'div'], ['DefinitionTerm', 'dt'],
  ['DefinitionDescription', 'dd'], ['TableCaption', 'caption'], ['TableHead', 'thead'],
  ['TableBody', 'tbody'], ['TableFoot', 'tfoot'], ['TableRow', 'tr'],
  ['TableColumnGroup', 'colgroup'],
  ['Figure', 'figure'], ['Caption', 'figcaption'],
]);

/** Components whose `kind` token is a staging label on a fixed tag. */
const KIND_TAGS = new Map([
  ['Article', 'article'], ['Section', 'section'], ['Block', 'div'],
  ['Inline', 'span'], ['Phrase', 'span'], ['Separator', 'hr'],
]);

/** Callout kinds from `skills/webhelp-lite-element-rendering/references/reference.md`. */
const CALLOUT_TYPES = Object.freeze([
  'note', 'tip', 'important', 'caution', 'warning', 'danger', 'attention',
  'restriction', 'remember', 'fastpath', 'trouble', 'other',
]);

/** Header scopes accepted by `TableCell`. */
const CELL_SCOPES = Object.freeze(['row', 'col', 'rowgroup', 'colgroup']);

/**
 * Render one rendering primitive.
 *
 * @param {string} name The name of the rendering primitive.
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateComponentContext} context Render security policy, image base,
 *   source location, topic id scope, and addressing context for Link and Area.
 * @param {string} key React key for the emitted element.
 * @returns {import('react').ReactNode} The rendered component.
 */
// eslint-disable-next-line complexity, sonarjs/cognitive-complexity -- docs/plans/t-copied-complexity.md
export function renderTemplateComponent(name, attrs, children, context, key) {
  const shared = sharedProps(name, attrs, key, context.ancestorTopicId, context.dataLoc);
  if (TEMPLATE_MEDIA_COMPONENTS.has(name)) {
    return renderTemplateMediaComponent(name, attrs, children, context, shared);
  }
  if (TEMPLATE_INTERACTIVE_COMPONENTS.has(name)) {
    return renderTemplateInteractiveComponent(
      name, attrs, children, context, shared, resolveResource,
    );
  }
  const plainTag = PLAIN_TAGS.get(name);
  if (plainTag) return createElement(plainTag, shared, children);

  if (name === 'Phrase') return renderPhrase(attrs, children, shared);
  const kindTag = KIND_TAGS.get(name);
  if (kindTag) {
    const props = { ...shared, 'data-template-kind': optionalText(attrs.get('kind')) };
    return kindTag === 'hr' ? createElement(kindTag, props) : createElement(kindTag, props, children);
  }
  if (name === 'Heading') return createElement(`h${integer(attrs.get('level'), 1, 6, 2)}`, shared, children);
  if (name === 'CodeBlock') {
    return createElement('pre', { ...shared, 'data-template-language': optionalText(attrs.get('language')) },
      createElement('code', null, children));
  }
  if (name === 'Tabs') return createElement(TemplateTabs, { shared }, children);
  if (name === 'Tab') return createElement(TemplateTab, { shared, label: optionalText(attrs.get('label')) }, children);
  if (name === 'CodeGroup') return createElement(TemplateCodeGroup, { shared }, children);
  if (name === 'List') {
    const ordered = bool(attrs.get('ordered'));
    return createElement(ordered ? 'ol' : 'ul', { ...shared, start: integer(attrs.get('start'), 1, 100000) }, children);
  }
  if (name === 'Table') {
    return createElement('table', { ...shared, 'data-template-summary': optionalText(attrs.get('summary')) }, children);
  }
  if (name === 'TableCell') return renderTableCell(attrs, children, shared);
  if (name === 'TableColumn') return createElement('col', {
    ...shared,
    span: integer(attrs.get('span'), 1, 1000, 1),
    width: integer(attrs.get('width'), 1, 1000),
  });
  if (name === 'Quote') return createElement('blockquote', {
    ...shared, cite: safeNavigationUrl(attrs.get('cite')),
  }, children);
  if (name === 'LinkList') return createElement('nav', {
    ...shared, 'aria-label': optionalText(attrs.get('label')),
  }, createElement('ul', null, children));
  if (name === 'CardGroup') return createElement('div', { ...shared, role: 'list' }, children);
  if (name === 'Card') return renderCard(attrs, children, shared);
  if (name === 'Footnote') return renderFootnote(attrs, children, shared);
  if (name === 'Callout') {
    return createElement('aside', {
      ...shared,
      'data-template-callout': enumValue(attrs.get('type'), CALLOUT_TYPES, 'other'),
      'aria-label': optionalText(attrs.get('label')),
    }, children);
  }
  if (name === 'Foldable') return renderFoldable(attrs, children, shared);
  return createElement('span', shared, children);
}

// ---------------------------------------------------------------------------
// Component internals
// ---------------------------------------------------------------------------

/**
 * Build the props every content component shares.
 *
 * `role` reaches `data-template-role` and never the HTML `role` attribute: the
 * HTML attribute would give authored content control over the accessibility
 * tree. `class` reaches `className` only after {@link templateClassName}
 * drops overlay and positioning utilities.
 *
 * @param {string} name Component name.
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {string} key React key for the emitted element.
 * @param {string|null|undefined} ancestorTopicId Nearest enclosing topic id.
 * @param {string|undefined} dataLoc Source location for the outermost component.
 * @returns {TemplateSharedProps} Shared React props.
 */
function sharedProps(name, attrs, key, ancestorTopicId, dataLoc) {
  return {
    key,
    id: TopicElementId.qualify(ancestorTopicId, optionalText(attrs.get('id'))) || undefined,
    lang: optionalText(attrs.get('lang')),
    dir: enumValue(attrs.get('dir'), ['ltr', 'rtl', 'auto']),
    title: optionalText(attrs.get('title')),
    className: templateClassName(attrs.get('class')),
    'data-template-role': optionalText(attrs.get('role')),
    'data-template-component': name,
    'data-loc': dataLoc,
  };
}

/** Semantic HTML tags selected by the closed `Phrase.kind` vocabulary. */
const PHRASE_TAGS = new Map([
  ['sup', 'sup'], ['sub', 'sub'], ['strong', 'strong'], ['emphasis', 'em'],
  ['code', 'code'], ['deleted', 'del'], ['inserted', 'ins'], ['marked', 'mark'],
]);

/**
 * Render a semantic phrase, or a safe span for an unknown token.
 *
 * @param {BindingValues} attrs Evaluated attributes.
 * @param {import('react').ReactNode} children Phrase content.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The semantic inline element.
 */
function renderPhrase(attrs, children, shared) {
  const kind = optionalText(attrs.get('kind'));
  return createElement(PHRASE_TAGS.get(kind) || 'span', {
    ...shared, 'data-template-kind': kind,
  }, children);
}

/**
 * Render a card with an application-owned list-item role.
 *
 * @param {BindingValues} attrs Evaluated attributes.
 * @param {import('react').ReactNode} children Card content.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The card element.
 */
function renderCard(attrs, children, shared) {
  const href = safeNavigationUrl(attrs.get('href'));
  const body = createElement('article', { ...shared, role: 'listitem' }, children);
  return href ? createElement('a', { key: shared.key, href, 'data-template-card-link': '' }, body) : body;
}

/**
 * Render `TableCell` as a header or a data cell.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered cell.
 */
function renderTableCell(attrs, children, shared) {
  return createElement(bool(attrs.get('header')) ? 'th' : 'td', {
    ...shared,
    colSpan: integer(attrs.get('colspan'), 1, 1000, 1),
    rowSpan: integer(attrs.get('rowspan'), 1, 1000, 1),
    scope: enumValue(attrs.get('scope'), CELL_SCOPES),
    headers: optionalText(attrs.get('headers')),
  }, children);
}

/**
 * Render `Footnote` with its optional visible callout marker.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered footnote.
 */
function renderFootnote(attrs, children, shared) {
  const marker = text(attrs.get('marker'));
  if (marker === '') return createElement('span', shared, children);
  return createElement('span', shared, createElement('sup', { key: 'marker' }, marker), children);
}

/**
 * Render `Foldable` as a disclosure element.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered disclosure.
 */
function renderFoldable(attrs, children, shared) {
  return createElement(
    'details',
    { ...shared, open: bool(attrs.get('open')) },
    createElement('summary', { key: 'summary' }, text(attrs.get('summary'))),
    children,
  );
}
