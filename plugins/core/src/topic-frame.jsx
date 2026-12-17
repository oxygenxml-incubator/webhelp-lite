/**
 * `TopicFrame`: the render contexts of one topic and the walk of its topic
 * tree. Also the topic shell (`TopicDocumentArticle`) and the title
 * (`RTitle`), because the topic depth and the caption numbers are render
 * contexts of `core`. The element registry of `elements` adds `RTitle`.
 *
 * Every element component reads its position in the publication from the
 * render contexts. `TopicFrame` fills them, fills the host ports that the host
 * gives, and walks the topic tree. A host port that the host does not give
 * keeps the value of a provider above the frame, or the default of the port
 * (`docs/concepts/rendering.md#host-port`).
 */

import React, { createContext, useContext } from 'react';

import {
  FigureDescContext, FigureNumberContext, HeadingOffsetContext, ImageBaseContext, RawContentBaseContext, TitleContext, TopicBaseContext,
  TopicDepthContext, TopicResolutionContext, TopicRouteResolverContext,
} from './contexts.jsx';
import { ditaComponentOf, isDitaElementChild, topicNodeOf } from './children.js';
import { DitaClass, isTopicDocumentNode, resolveTopicDir } from './dita.js';
import { captionPrefix, useGeneratedText } from './generated-text.js';
import { DocumentNumberingScope } from './numbering.jsx';
import {
  ElementRegistryContext, LinkResolverContext, NodeKindRendererContext, ResourceResolverContext, RouteLinkContext,
} from './ports.jsx';
import { TopicNodes, rendersFootnoteInPlace } from './walk.jsx';

/**
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 * @typedef {import('./topic-tree.js').ElementNode} ElementNode
 */

/**
 * Where a footnote renders.
 *
 * @typedef {object} FootnotePlacement
 * @property {ReadonlySet<ElementNode>} listed The footnotes that the topic lists after its body.
 * @property {boolean} inList True inside that list, where a footnote renders its text.
 */

/** @type {import('react').Context<FootnotePlacement>} */
const FootnotePlacementContext = createContext(
  /** @type {FootnotePlacement} */ ({ listed: new Set(), inList: false }),
);

/**
 * The text direction that a topic article sets, from its `@dir` or its
 * `@xml:lang`, for the headings inside it. Undefined when no enclosing article
 * sets one.
 *
 * @type {import('react').Context<string|undefined>}
 */
const TopicDirContext = createContext(/** @type {string|undefined} */ (undefined));

/**
 * What {@link TopicFrame} renders.
 *
 * @typedef {object} TopicFrameProps
 * @property {TopicNode[]|null} [nodes] Nodes of the topic tree. The frame walks
 *   them when `children` is null.
 * @property {import('./contexts.jsx').TopicResolution|null} [topicResolution] The topic on screen.
 * @property {import('./types.js').TopicRouteResolverPort|null} [topicRouteResolver]
 *   The route table that a link asks for its target.
 * @property {string} [topicBasePath] Route of the topic directory, for relative links.
 * @property {string} [imageBasePath] Address base of the images of the topic.
 * @property {string|null} [rawContentBase] Address base of the raw content of the publication.
 * @property {Array<{ key: import('./types.js').NumberingGroupKey, nodes: TopicNode[]|null }>|null} [numberingGroups]
 *   The numbering groups of a page with several topics, or null for one topic.
 * @property {import('./ports.jsx').ElementRegistry} [elementRegistry] Element registry port.
 * @property {import('./ports.jsx').LinkResolver|null} [linkResolver] Link resolver port.
 * @property {import('./ports.jsx').ResourceResolver} [resourceResolver] Resource resolver port.
 * @property {import('./ports.jsx').NodeKindRenderer|null} [nodeKindRenderer] Node kind renderer port.
 * @property {import('react').ComponentType<import('./ports.jsx').RouteLinkProps>} [navigationLink]
 *   Navigation port: the link component of a route of the publication.
 * @property {import('react').ReactNode} [children] Content that replaces the
 *   walk of `nodes`, in the same contexts.
 */

/**
 * Render a topic tree in the render contexts.
 *
 * @param {TopicFrameProps} props The topic, its position in the publication, and the host ports.
 * @returns {import('react').ReactElement} The topic.
 */
export function TopicFrame({
  nodes = null,
  topicResolution = null,
  topicRouteResolver = null,
  topicBasePath,
  imageBasePath,
  rawContentBase = null,
  numberingGroups = null,
  children = null,
  elementRegistry,
  linkResolver,
  resourceResolver,
  nodeKindRenderer,
  navigationLink,
}) {
  // The topic path in the key prefix makes React mount new elements when the page shows another topic.
  let content = children ?? (
    <TopicNodes nodes={nodes} keyPrefix={`topic-${topicResolution?.topicPath || ''}`} />
  );
  content = withPort(RouteLinkContext, navigationLink, content);
  content = withPort(NodeKindRendererContext, nodeKindRenderer, content);
  content = withPort(ResourceResolverContext, resourceResolver, content);
  content = withPort(LinkResolverContext, linkResolver, content);
  content = withPort(ElementRegistryContext, elementRegistry, content);

  return (
    <TopicResolutionContext.Provider value={topicResolution || null}>
      <TopicRouteResolverContext.Provider value={topicRouteResolver}>
        <TopicBaseContext.Provider value={topicBasePath || ''}>
          <ImageBaseContext.Provider value={imageBasePath || ''}>
            <RawContentBaseContext.Provider value={rawContentBase}>
              <DocumentNumberingScope groups={numberingGroups}>{content}</DocumentNumberingScope>
            </RawContentBaseContext.Provider>
          </ImageBaseContext.Provider>
        </TopicBaseContext.Provider>
      </TopicRouteResolverContext.Provider>
    </TopicResolutionContext.Provider>
  );
}

/**
 * The props of the topic shell, which every topic type gives to it.
 *
 * @typedef {object} TopicDocumentProps
 * @property {import('react').ReactNode} [children] The topic body.
 * @property {string} [id] The `@id` of the topic, which becomes the `<article>` id.
 * @property {string} [xmlLang] The `@xml:lang` of the topic.
 * @property {string} [dir] The authored `@dir`, which wins over the one from `xml:lang`.
 * @property {string} [dataLoc] Source location marker.
 * @property {ElementNode} [topicNode] The node of the topic, which the walk gives. Without it,
 *   the topic lists the footnotes of the children that render through the walk.
 */

/**
 * The `<article>` of a topic, concept, task, and the other topic types.
 * `data-topic-depth` lets `styles/dita-content.css` space the topics by their
 * place in the map: two root topics of the full-publication page need a break,
 * and a nested topic needs block spacing only.
 *
 * @param {TopicDocumentProps} props The topic.
 * @returns {import('react').ReactElement} The `<article>`.
 */
export function TopicDocumentArticle({ children, id, xmlLang, dir, dataLoc, topicNode }) {
  const topicDepth = useContext(TopicDepthContext);
  const inheritedDir = useContext(TopicDirContext);
  const resolvedDir = resolveTopicDir(dir, xmlLang);
  const registry = useContext(ElementRegistryContext);
  return (
    <TopicDirContext.Provider value={resolvedDir ?? inheritedDir}>
      <TopicDepthContext.Provider value={topicDepth + 1}>
        <TitleContext.Provider value="topic">
          <article
            id={id}
            lang={xmlLang}
            dir={resolvedDir}
            className="wh-topic-article"
            data-topic-depth={topicDepth}
            data-loc={dataLoc}
          >
            <TopicFootnotes footnotes={collectTopicFootnotes(topicNode, children, registry)} ancestorTopicId={id ?? null}>
              {children}
            </TopicFootnotes>
          </article>
        </TitleContext.Provider>
      </TopicDepthContext.Provider>
    </TopicDirContext.Provider>
  );
}

/**
 * The six HTML heading tags. A tuple of literal types, because JSX resolves an
 * intrinsic element from the type of the tag name.
 *
 * @type {readonly ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']}
 */
const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

/**
 * A DITA title: a heading or a figure caption, from the title role. A table
 * writes the caption of its title itself (`table-frame.jsx` of `elements`). The `@id` stays on the heading, so a section title keeps its
 * anchor (dita-ot/dita-ot#3612 loses it). `styles/dita-content.css` owns the
 * size and the spacing of `.wh-topic h1` to `h6`.
 *
 * @param {{ children?: import('react').ReactNode, id?: string, dataLoc?: string }} props The title.
 * @returns {import('react').ReactElement} The heading or the caption.
 */
export function RTitle({ children, id, dataLoc }) {
  const titleContext = useContext(TitleContext);
  const topicDepth = useContext(TopicDepthContext);
  const headingOffset = useContext(HeadingOffsetContext);
  const figureNumber = useContext(FigureNumberContext);
  const figureDesc = useContext(FigureDescContext);
  const topicDir = useContext(TopicDirContext);
  const text = useGeneratedText();

  if (titleContext === 'fig') {
    const prefix = captionPrefix(text, 'fig', figureNumber);
    return (
      <figcaption id={id} className="dita-fig-caption" data-loc={dataLoc}>
        {prefix}{children}{figureDesc ? <>{'. '}{figureDesc}</> : null}
      </figcaption>
    );
  }
  const outlineLevel = Math.max(titleContext === 'topic' ? topicDepth : topicDepth + 1 + headingOffset, 1);
  const level = Math.min(outlineLevel, HEADING_TAGS.length);
  const Tag = HEADING_TAGS[level - 1];
  // The `html5` transtype marks the title of a part of the topic `sectiontitle`.
  const kind = titleContext === 'topic' ? '' : ' sectiontitle';
  // With no direction from the topic, the text of the heading sets it, so an
  // Arabic title aligns to the right like its row in the table of contents.
  const headingDir = topicDir ? undefined : 'auto';
  // HTML stops at h6; a deeper heading keeps its outline level for assistive technology and the style sheet.
  const ariaLevel = outlineLevel > HEADING_TAGS.length ? outlineLevel : undefined;
  return (
    <Tag id={id} className={`wh-heading wh-heading-${level}${kind}`} dir={headingDir} aria-level={ariaLevel} data-loc={dataLoc}>
      {children}
    </Tag>
  );
}

/**
 * @returns {FootnotePlacement} The placement of the footnote that reads it.
 */
export function useFootnotePlacement() {
  return useContext(FootnotePlacementContext);
}

/**
 * Whether a table-like element has a direct `RTitle` child. An untitled simple
 * table has no caption and takes no table number. Only the direct children
 * count, so a nested titled structure does not number its ancestor.
 *
 * @param {import('react').ReactNode} children The rendered children of the element.
 * @returns {boolean} True when the element has a direct `RTitle` child.
 */
export function hasDirectDitaTitleChild(children) {
  return React.Children.toArray(children).some((child) => isDitaElementChild(child) && ditaComponentOf(child) === RTitle);
}

/**
 * Wrap the content in the provider of one host port, or keep it when the host
 * does not give the port.
 *
 * @template T
 * @param {import('react').Context<T>} Context The context of the port.
 * @param {T|undefined} value The value that the host gives.
 * @param {import('react').ReactNode} content The content.
 * @returns {import('react').ReactNode} The content, in the provider when a value is given.
 */
function withPort(Context, value, content) {
  return value === undefined ? content : <Context.Provider value={value}>{content}</Context.Provider>;
}

/**
 * The topic content, and the list of its footnote texts after the body.
 *
 * A footnote is phrasing content: it sits inside a paragraph. Its text must
 * not break the paragraph, so the paragraph shows only the callout, and the
 * topic lists the footnote texts after its body, as the `html5` transtype does.
 * The list renders the footnote nodes again, through the walk.
 *
 * @param {{ footnotes: ElementNode[], ancestorTopicId: string|null, children?: import('react').ReactNode }} props
 *   The footnotes of the topic, the topic id, and the topic content whose callouts point at the list.
 * @returns {import('react').ReactElement} The topic content, with the list.
 */
function TopicFootnotes({ footnotes, ancestorTopicId, children }) {
  if (footnotes.length === 0) {
    return <>{children}</>;
  }
  const listed = new Set(footnotes);
  // A chunked page puts nested topics among the children. The list belongs to
  // this topic, so it goes before the first of them.
  const parts = React.Children.toArray(children);
  const firstNestedTopic = parts.findIndex((child) => {
    const node = topicNodeOf(child);
    return node !== null && isTopicDocumentNode(node);
  });
  const splitAt = firstNestedTopic === -1 ? parts.length : firstNestedTopic;
  return (
    <FootnotePlacementContext.Provider value={{ listed, inList: false }}>
      {parts.slice(0, splitAt)}
      <div className="fn-list">
        <FootnotePlacementContext.Provider value={{ listed, inList: true }}>
          <TopicNodes nodes={footnotes} keyPrefix="fn" ancestorTopicId={ancestorTopicId} />
        </FootnotePlacementContext.Provider>
      </div>
      {parts.slice(splitAt)}
    </FootnotePlacementContext.Provider>
  );
}

/**
 * The footnotes of one topic, in document order. A nested topic keeps its own.
 *
 * @param {ElementNode|undefined} topicNode The node of the topic, if known.
 * @param {import('react').ReactNode} children Rendered children of the topic article.
 * @param {import('./ports.jsx').ElementRegistry} registry The element registry.
 * @returns {ElementNode[]} The `fn` elements.
 */
function collectTopicFootnotes(topicNode, children, registry) {
  const nodes = topicNode
    ? topicNode.children.filter((child) => child.kind === 'element')
    : React.Children.toArray(children).map(topicNodeOf).filter((node) => node !== null);
  /** @type {ElementNode[]} */
  const footnotes = [];
  for (const node of nodes) {
    collectFootnotes(node, footnotes, registry);
  }
  return footnotes;
}

/**
 * @param {ElementNode} node An element of the topic.
 * @param {ElementNode[]} footnotes The list to add to. The function changes it.
 * @param {import('./ports.jsx').ElementRegistry} registry The element registry.
 * @returns {void}
 */
function collectFootnotes(node, footnotes, registry) {
  if (isTopicDocumentNode(node)) {
    return;
  }
  if (DitaClass.of(node).hasToken('topic/fn')) {
    if (!rendersFootnoteInPlace(registry, node)) footnotes.push(node);
    return;
  }
  for (const child of node.children || []) {
    if (child.kind === 'element') {
      collectFootnotes(child, footnotes, registry);
    }
  }
}
