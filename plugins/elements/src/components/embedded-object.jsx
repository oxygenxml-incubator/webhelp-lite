/**
 * DITA `<object>`, `<video>`, and `<audio>` rendering under the render security policy.
 *
 * The embed kind comes from the authored markup — `@outputclass`, `@type`, and the
 * media type of the path — never from the shape of the URL, because "starts with
 * http" and "contains /embed/" classify an attacker-chosen document as an embed.
 *
 * A frame renders only for a URL that matches `trusted_code_locations`. Media
 * renders only from a location the resource policy accepts. Everything else
 * becomes a link, so the reader can still reach the content and decide to leave
 * the help site.
 *
 * WebHelp never renders an `<object>` element: that element can start plugin, PDF,
 * and HTML document handling that the frame policy does not cover.
 */

import React, { useState } from 'react';

import {
  DitaClass,
  RenderSecurityPolicy,
  ditaElementChildOfType,
  extractNodeText,
  topicNodeOf,
  useRenderSecurityPolicy,
  useResourceUrl,
} from '@oxygenxml/webhelp-lite-core';
import { RDesc } from './links.jsx';
import { cssLength } from './media.jsx';

/**
 * @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} ElementNode
 * @typedef {{ src: string, type?: string }} MediaSource
 * @typedef {{ src: string, kind?: string, srcLang?: string, label?: string }} MediaTrack
 * @typedef {{ autoPlay?: boolean, controls?: boolean, loop?: boolean, muted?: boolean }} MediaPlayback
 * @typedef {{ kind: 'video'|'audio', sources: MediaSource[], tracks?: MediaTrack[], poster?: string,
 *   width?: string|number, height?: string|number, playback?: MediaPlayback, label?: string }} Media
 * @typedef {{ children?: React.ReactNode, href?: string, format?: string, width?: string, height?: string,
 *   autoplay?: string, controls?: string, loop?: string, muted?: string, id?: string,
 *   dataLoc?: string }} MediaElementProps
 */

/** Class name of the container that holds a blocked embed. */
export const BLOCKED_EMBED_CLASS_NAME = 'wh-blocked-embed';

// DITA-OT has no string for these, because the `html5` output writes no
// placeholder and no frame name: they are English.
const MEDIA_NOT_AVAILABLE = 'Media not available';
const EMBEDDED_CONTENT_NAME = 'Embedded content';

/** Permissions a trusted frame may use; a video embed needs no more than these. */
const FRAME_PERMISSIONS = 'autoplay; encrypted-media; fullscreen; picture-in-picture';

/** Sandbox tokens for a trusted cross-origin frame. */
const CROSS_ORIGIN_FRAME_SANDBOX = 'allow-scripts allow-same-origin allow-presentation';

/**
 * Sandbox tokens for a frame that resolves to the WebHelp origin.
 *
 * `allow-same-origin` together with `allow-scripts` lets a same-origin document
 * remove its own sandbox, so a frame with no scheme — which resolves to the origin
 * that serves the page — keeps scripting only.
 */
const SAME_ORIGIN_FRAME_SANDBOX = 'allow-scripts allow-presentation';

/** Media file extensions rendered with a `<video>` element. */
const VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|ogv)(?:$|[?#])/i;

/** Media file extensions rendered with an `<audio>` element. */
const AUDIO_EXTENSIONS = /\.(mp3|m4a|oga|ogg|wav|flac)(?:$|[?#])/i;

/**
 * Render DITA `<object>`.
 *
 * @param {{ children?: React.ReactNode, data?: string, width?: string|number,
 *   height?: string|number, type?: string, outputclass?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RObject({ children, data, width, height, type, outputclass, dataLoc }) {
  const resourceUrl = useResourceUrl();
  const policy = useRenderSecurityPolicy();

  if (!data) return <div data-loc={dataLoc}>{children}</div>;

  const src = resourceUrl(data);
  const kind = classifyEmbedKind({ outputclass, type, src });

  if (kind === 'frame' && policy.allowsCodeLocation(src)) {
    return <TrustedFrame src={src} width={width} height={height} dataLoc={dataLoc}>{children}</TrustedFrame>;
  }
  if (kind === 'video' || kind === 'audio') {
    /** @type {Media} */
    const media = { kind, sources: [{ src, type: mediaTypeOf(type) }], width, height, playback: { controls: true } };
    return <ObjectMedia media={media} href={data} fallback={children} dataLoc={dataLoc} />;
  }
  return <BlockedEmbed href={data} resolvedHref={src} dataLoc={dataLoc}>{children}</BlockedEmbed>;
}

/**
 * Renders nothing (`<param>` values are consumed by `RObject`), so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RParam() {
  return null;
}

/**
 * DITA 2.0 [`<video>`](https://dita-lang.org/2.0/dita/langRef/base/video). "A
 * video resource can be referenced by `@href`, `@keyref`, and nested
 * `<media-source>` elements". "When a video resource cannot be rendered in a
 * meaningful way, processors SHOULD render the contents of the `<fallback>`
 * element".
 *
 * @param {MediaElementProps} props
 * @returns {React.ReactElement}
 */
export function RVideo(props) {
  return <MediaElement kind="video" props={props} />;
}

/**
 * DITA 2.0 [`<audio>`](https://dita-lang.org/2.0/dita/langRef/base/audio); it
 * follows the rules of `<video>`.
 *
 * @param {MediaElementProps} props
 * @returns {React.ReactElement}
 */
export function RAudio(props) {
  return <MediaElement kind="audio" props={props} />;
}

/**
 * The content to show when the player cannot play the media.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RFallback({ children, dataLoc }) {
  return <div className="dita-media__fallback" data-loc={dataLoc}>{children}</div>;
}

/**
 * Renders nothing: the player reads the poster image, so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RVideoPoster() {
  return null;
}

/**
 * Renders nothing: the player reads the media source, so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RMediaSource() {
  return null;
}

/**
 * Renders nothing: the player reads the text track, so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RMediaTrack() {
  return null;
}

/**
 * The player of an object that holds a video or an audio file, or a link when
 * the resource policy blocks it.
 *
 * @param {{ media: Media, href: string, fallback: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function ObjectMedia({ media, href, fallback, dataLoc }) {
  const policy = useRenderSecurityPolicy();
  const { src } = media.sources[0];
  if (policy.allowsResource(src)) {
    return <MediaPlayer media={media} fallback={fallback} dataLoc={dataLoc} />;
  }
  return <BlockedEmbed href={href} resolvedHref={src} dataLoc={dataLoc}>{fallback}</BlockedEmbed>;
}

/**
 * Render an object as a sandboxed frame for a URL in `trusted_code_locations`.
 *
 * @param {{ children?: React.ReactNode, src: string, width?: string|number,
 *   height?: string|number, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function TrustedFrame({ children, src, width, height, dataLoc }) {
  const size = mediaSize(width, height);
  const frameName = EMBEDDED_CONTENT_NAME;
  return (
    <div className="my-4" data-loc={dataLoc}>
      <iframe
        src={src}
        style={size.style}
        loading="lazy"
        sandbox={RenderSecurityPolicy.hasUrlScheme(src) ? CROSS_ORIGIN_FRAME_SANDBOX : SAME_ORIGIN_FRAME_SANDBOX}
        allow={FRAME_PERMISSIONS}
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        title={extractNodeText(children).trim() || frameName}
        className={['dita-media__player border-0', size.className].filter(Boolean).join(' ')}
      />
    </div>
  );
}

/**
 * A `<video>` or `<audio>` element. A source that the resource policy blocks
 * becomes a link; with no source at all, the fallback shows.
 *
 * @param {{ kind: 'video'|'audio', props: MediaElementProps }} params
 * @returns {React.ReactElement}
 */
function MediaElement({ kind, props }) {
  const resourceUrl = useResourceUrl();
  const policy = useRenderSecurityPolicy();
  const { children, id, dataLoc } = props;
  const media = authoredMedia(kind, props, resourceUrl);
  const fallback = mediaFallback(children);
  const playable = media.sources.filter((source) => policy.allowsResource(source.src));

  if (playable.length > 0) {
    const poster = media.poster && policy.allowsResource(media.poster) ? media.poster : undefined;
    const tracks = (media.tracks ?? []).filter((track) => policy.allowsResource(track.src));
    return <MediaPlayer media={{ ...media, sources: playable, poster, tracks }} fallback={fallback} id={id} dataLoc={dataLoc} />;
  }
  if (media.sources.length > 0) {
    const blocked = media.sources[0].src;
    return <BlockedEmbed href={blocked} resolvedHref={blocked} dataLoc={dataLoc}>{media.label}</BlockedEmbed>;
  }
  return <MediaUnavailable fallback={fallback} id={id} dataLoc={dataLoc} />;
}

/**
 * The media a `<video>` or `<audio>` element names: `@href` first, then each `<media-source>`.
 *
 * @param {'video'|'audio'} kind Player element.
 * @param {MediaElementProps} props Authored attributes and rendered children.
 * @param {(href: string) => string} resolve Resolves an authored path against the topic.
 * @returns {Media}
 */
function authoredMedia(kind, props, resolve) {
  const { children, href, format } = props;
  const sourceChildren = childNodesOfType(children, 'topic/media-source')
    .map((node) => ({ href: node.attrs.href, format: node.attrs.format }));
  const sources = [{ href, format }, ...sourceChildren]
    .filter((source) => typeof source.href === 'string' && source.href !== '')
    .map((source) => ({ src: resolve(source.href), type: mediaTypeOf(source.format) }));
  const posterHref = childNodesOfType(children, 'topic/video-poster')[0]?.attrs.href;
  return {
    kind,
    sources,
    tracks: mediaTracks(children, resolve),
    poster: posterHref ? resolve(posterHref) : undefined,
    width: props.width,
    height: props.height,
    playback: mediaPlayback(props),
    label: childElementText(children, RDesc),
  };
}

/**
 * The text tracks of a player
 * ([`<media-track>`](https://dita-lang.org/2.0/dita/langRef/base/media-track)).
 *
 * @param {React.ReactNode} children Rendered children of the media element.
 * @param {(href: string) => string} resolve Resolves an authored path against the topic.
 * @returns {MediaTrack[]}
 */
function mediaTracks(children, resolve) {
  return childNodesOfType(children, 'topic/media-track')
    .filter((node) => Boolean(node.attrs.href))
    .map((node) => ({
      src: resolve(node.attrs.href),
      kind: node.attrs.kind,
      srcLang: node.attrs.srclang,
      label: plainTextOf(node) || undefined,
    }));
}

/**
 * The playback attributes of a player.
 *
 * The spec gives `true` as the default of `@autoplay`, `@loop`, and `@muted`
 * ([`<video>`](https://dita-lang.org/2.0/dita/langRef/base/video)), and also
 * says "When not specified, the default behavior is determined by the user
 * agent". The renderer follows the second rule: only an authored `true` starts,
 * loops, or mutes the media. `@controls` defaults to `true`.
 *
 * @param {MediaElementProps} props Authored attributes.
 * @returns {MediaPlayback}
 */
function mediaPlayback({ autoplay, controls, loop, muted }) {
  return {
    autoPlay: autoplay === 'true',
    controls: controls !== 'false',
    loop: loop === 'true',
    muted: muted === 'true',
  };
}

/**
 * The content to show in place of a player: the `<fallback>` child, else the description.
 *
 * @param {React.ReactNode} children Rendered children of the media element.
 * @returns {React.ReactNode}
 */
function mediaFallback(children) {
  const fallback = React.Children.toArray(children).find((child) => hasClassToken(topicNodeOf(child), 'topic/fallback'));
  return fallback ?? childElementText(children, RDesc);
}

/**
 * A player that shows its fallback when the media cannot load. The browser
 * tries the sources in order, so the error of the last source means that no
 * source plays.
 *
 * @param {{ media: Media, fallback: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function MediaPlayer({ media, fallback, id, dataLoc }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <MediaUnavailable fallback={fallback} id={id} dataLoc={dataLoc} />;
  const Player = media.kind;
  const lastIndex = media.sources.length - 1;
  const fail = () => setFailed(true);
  const size = mediaSize(media.width, media.height);
  return (
    <div id={id} className="dita-media" data-loc={dataLoc}>
      <Player
        className={['dita-media__player', size.className].filter(Boolean).join(' ')}
        style={size.style}
        poster={media.poster}
        aria-label={media.label || undefined}
        {...media.playback}
      >
        {media.sources.map((source, index) => (
          <source key={source.src} src={source.src} type={source.type} onError={index === lastIndex ? fail : undefined} />
        ))}
        {(media.tracks ?? []).map((track) => (
          <track key={track.src} src={track.src} kind={track.kind} srcLang={track.srcLang} label={track.label} />
        ))}
      </Player>
    </div>
  );
}

/**
 * The fallback of media that cannot play.
 *
 * @param {{ fallback: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function MediaUnavailable({ fallback, id, dataLoc }) {
  const notAvailable = MEDIA_NOT_AVAILABLE;
  return (
    <div id={id} className="dita-media dita-media--unavailable" data-loc={dataLoc}>
      {extractNodeText(fallback).trim() ? fallback : notAvailable}
    </div>
  );
}

/**
 * The CSS size of a player. With both lengths in pixels, the player keeps the
 * aspect ratio when the column is narrower than the authored width, and the
 * style sheet sets the width from `--wh-media-width`. A player of no authored
 * size gets the column-width box of the style sheet before its metadata loads.
 *
 * @param {string|number|undefined} width Authored `@width`.
 * @param {string|number|undefined} height Authored `@height`.
 * @returns {{ style: React.CSSProperties, className: string }}
 */
function mediaSize(width, height) {
  const cssWidth = cssLength(width);
  const cssHeight = cssLength(height);
  if (cssWidth?.endsWith('px') && cssHeight?.endsWith('px')) {
    return {
      // A custom property is not a key of `CSSProperties`: React passes it to the style as written.
      style: /** @type {React.CSSProperties} */ ({ '--wh-media-width': cssWidth, aspectRatio: `${parseFloat(cssWidth)} / ${parseFloat(cssHeight)}` }),
      className: 'dita-media__player--sized',
    };
  }
  const style = { width: cssWidth ?? undefined, height: cssHeight ?? undefined };
  return { style, className: cssWidth || cssHeight ? '' : 'dita-media__player--unsized' };
}

/**
 * @param {string|undefined} format Authored `@format`.
 * @returns {string|undefined} The MIME type, or undefined for a format such as `mp4` that names no type.
 */
function mediaTypeOf(format) {
  return format?.includes('/') ? format : undefined;
}

/**
 * The topic tree nodes of the children with one class token. A media child
 * renders behind the memoized element of the walk, so its component type does
 * not name it; its node does.
 *
 * @param {React.ReactNode} children Rendered children of the media element.
 * @param {string} token The class token, for example `topic/media-source`.
 * @returns {ElementNode[]}
 */
function childNodesOfType(children, token) {
  return React.Children.toArray(children)
    .map(topicNodeOf)
    .filter(/**
     * @param {ElementNode|null} node Node of a child.
     * @returns {node is ElementNode} True for a node with the token.
     */
      (node) => hasClassToken(node, token));
}

/**
 * @param {ElementNode|null} node A topic tree node, or null.
 * @param {string} token The class token.
 * @returns {boolean} True when the node has the token.
 */
function hasClassToken(node, token) {
  return node !== null && DitaClass.of(node).hasToken(token);
}

/**
 * @param {ElementNode} node An element with text content.
 * @returns {string} Its text, trimmed.
 */
function plainTextOf(node) {
  return node.children.map((child) => (child.kind === 'text' ? child.value : '')).join('').trim();
}

/**
 * @param {React.ReactNode} children Rendered children of the parent.
 * @param {React.ElementType} component The child's component.
 * @returns {string} The child's text, or an empty string when there is no such child.
 */
function childElementText(children, component) {
  const child = ditaElementChildOfType(children, component);
  return child ? extractNodeText(child.props.children).trim() : '';
}

/**
 * Render a blocked embed as a link to the embedded document.
 *
 * The link target passes the navigation-scheme policy, so a `javascript:` or
 * `data:` value renders text only and never an anchor.
 *
 * @param {{ children?: React.ReactNode, href?: string, resolvedHref?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function BlockedEmbed({ children, href, resolvedHref, dataLoc }) {
  const safeHref = RenderSecurityPolicy.allowedLinkHref(href);
  const fallbackText = extractNodeText(children).trim();
  const linkText = fallbackText || String(href || '');

  return (
    <div className={`${BLOCKED_EMBED_CLASS_NAME} my-4`} data-loc={dataLoc} data-blocked-embed={resolvedHref}>
      {safeHref
        ? <a href={safeHref} target="_blank" rel="noopener noreferrer">{linkText}</a>
        : <span>{linkText}</span>}
    </div>
  );
}

/**
 * Classify the embed kind of an authored object.
 *
 * @param {{outputclass?: string, type?: string, src: string}} params
 * @returns {'frame'|'video'|'audio'|'blocked'}
 */
function classifyEmbedKind({ outputclass, type, src }) {
  const mediaType = String(type || '').toLowerCase();
  const outputClasses = String(outputclass || '').toLowerCase();

  if (outputClasses.split(/\s+/).includes('iframe')) return 'frame';
  if (mediaType.startsWith('video/') || VIDEO_EXTENSIONS.test(src)) return 'video';
  if (mediaType.startsWith('audio/') || AUDIO_EXTENSIONS.test(src)) return 'audio';
  return 'blocked';
}
