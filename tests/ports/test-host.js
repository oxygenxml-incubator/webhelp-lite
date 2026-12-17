/**
 * A test host for the port tests. It renders a node of another `kind` and
 * replaces one registry component.
 */

import { createElement, useContext } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  ElementRegistry, RouteLinkContext, TopicDocumentArticle, TopicFrame, RTitle,
  isInternalHref, useLinkUrl, useResourceUrl,
} from '../../plugins/core/src/index.js';

function RTopic({ id, children }) {
  return createElement(TopicDocumentArticle, { id }, children);
}

function RP({ children }) {
  return createElement('p', null, children);
}

function RXref({ href, format, scope, children }) {
  const linkUrl = useLinkUrl();
  const Link = useContext(RouteLinkContext);
  const url = linkUrl(href, { format, scope });
  if (!url) return createElement('span', null, children);
  return createElement(isInternalHref(url) ? Link : 'a', { href: url }, children);
}

function RImage({ href }) {
  const resourceUrl = useResourceUrl();
  return createElement('img', { src: resourceUrl(href) });
}

/** The registry of the static site in these tests. */
export const SITE_REGISTRY = new ElementRegistry({ RTopic, RTitle, RP, RXref, RImage });

/** The `RP` of the test host. */
export function HostParagraph({ children }) {
  return createElement('p', { className: 'host' }, children);
}

/** The node kind renderer of the test host: it renders a node of kind `slot`. */
export function HostNodeKindRenderer({ node, keyPrefix, renderNodes }) {
  if (node.kind !== 'slot') return null;
  return createElement('span', { className: 'slot' }, renderNodes(node.fallback, keyPrefix));
}

/**
 * Render a topic tree in a `TopicFrame` with the static site registry.
 *
 * @param {import('../../plugins/core/src/topic-tree.js').TopicNode[]} nodes Topic tree nodes.
 * @param {import('../../plugins/core/src/topic-frame.jsx').TopicFrameProps} [props] More props of `TopicFrame`.
 * @returns {string} The HTML.
 */
export function renderTopic(nodes, props = {}) {
  return renderToStaticMarkup(createElement(TopicFrame, { nodes, elementRegistry: SITE_REGISTRY, ...props }));
}
