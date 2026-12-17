import React, { useEffect, useRef, useState } from 'react';
import {
  DitaClass,
  FigureDescContext,
  FigureNumberContext,
  RTitle,
  RenderSecurityPolicy,
  TitleContext,
  ditaComponentOf,
  ditaElementChildOfType,
  ditaElementChildrenOfType,
  extractNodeText,
  hasDirectDitaTitleChild,
  isDitaElementChild,
  topicNodeOf,
  useDocumentNumber,
  useRenderSecurityPolicy,
  useResourceUrl,
} from '@oxygenxml/webhelp-lite-core';
import { positiveInt } from '../attribute-values.js';
import { RDesc, RXref } from './links.jsx';

/**
 * Render DITA `<image>`.
 *
 * An image loads from the origin that serves the page, from the publication's own
 * raw-content base, or from a `trusted_hosts` host. A blocked image keeps its
 * element and its alternate text but carries no source, so the blocked host
 * receives no request.
 *
 * An image the reader cannot see — blocked, with no target, or failed to load —
 * shows a placeholder box with its alternate text, so the reader knows that a
 * picture is missing and what it shows.
 *
 * @param {{ children?: React.ReactNode, href?: string, scale?: string, alt?: string, id?: string,
 *   placement?: string, align?: string, width?: string, height?: string, scalefit?: string,
 *   useMap?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RImage({
  children, href, scale, alt, id, placement, align, width, height, scalefit, useMap, dataLoc,
}) {
  const resourceUrl = useResourceUrl();
  const policy = useRenderSecurityPolicy();
  const [failedSrc, setFailedSrc] = useState(/** @type {string|null} */ (null));
  const isBlockPlacement = placement === 'break';
  const resolvedSrc = href ? resourceUrl(href) : '';
  const allowed = Boolean(resolvedSrc) && policy.allowsResource(resolvedSrc);
  const altText = imageAltText(alt, children);
  const size = imageSize({ width, height, scale, scalefit });
  const className = imageClassName(isBlockPlacement, align, size.className);
  const picture = allowed && failedSrc !== resolvedSrc
    ? (
      <LoadingImage
        src={resolvedSrc}
        alt={altText}
        id={id}
        style={size.style}
        className={className}
        scale={size.scale}
        inline={!isBlockPlacement}
        useMap={useMap}
        dataLoc={dataLoc}
        onFail={setFailedSrc}
      />
    )
    : (
      <ImagePlaceholder id={id} className={className} alt={altText} dataLoc={dataLoc}>
        <BlockedImageSource src={allowed ? '' : resolvedSrc} alt={altText} />
      </ImagePlaceholder>
    );
  // DITA-OT html5 wraps break-placement images with <br> tags.
  return isBlockPlacement ? <><br />{picture}<br /></> : picture;
}

/**
 * A box in place of an image the reader cannot see.
 *
 * @param {{ children?: React.ReactNode, id?: string, className: string, alt?: string, dataLoc?: string }} props
 *   `alt` is the text of the image. With none, the box says the image is not available.
 * @returns {React.ReactElement}
 */
export function ImagePlaceholder({ children, id, className, alt, dataLoc }) {
  const notAvailable = IMAGE_NOT_AVAILABLE;
  const label = alt || notAvailable;
  return (
    <span id={id} className={`${className} image-placeholder`} role="img" aria-label={label} data-loc={dataLoc}>
      <span className="image-placeholder__text" aria-hidden="true">{label}</span>
      {children}
    </span>
  );
}

/**
 * A figure. Its `desc` goes in the caption, after the title, as in the `html5`
 * output. With no title, the description is the caption.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, expanse?: string,
 *   frame?: string, className?: string, numberingNode?: import('@oxygenxml/webhelp-lite-core/types').ElementNode }} props
 *   `className` is the `html5` class of a specialization. `numberingNode` is the
 *   topic tree node of this figure, supplied by the topic tree walk; absent when
 *   a caller renders this component directly.
 * @returns {React.ReactElement}
 */
export function RFig({ children, id, dataLoc, expanse, frame, className, numberingNode = null }) {
  // The number comes from the page's numbering plan, so an insertion earlier in the
  // document renumbers this caption even when its own content did not change. See
  // `numbering.jsx` of `core`.
  const figureNumber = useDocumentNumber(
    'fig',
    numberingNode,
    numberingNode != null || hasDirectDitaTitleChild(children),
  );

  return (
    <FigureNumberContext.Provider value={figureNumber}>
      <TitleContext.Provider value="fig">
        <figure id={id} className={className} data-expanse={pageWideExpanse(expanse)} data-frame={figureFrame(frame)} data-loc={dataLoc}>
          {withDescInCaption(children)}
        </figure>
      </TitleContext.Provider>
    </FigureNumberContext.Provider>
  );
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RFiggroup({ children, dataLoc }) {
  // A figure group is not numbered: its title must not repeat the number of
  // the figure around it.
  return (
    <FigureNumberContext.Provider value={null}>
      <div className="figgroup" data-loc={dataLoc}>{children}</div>
    </FigureNumberContext.Provider>
  );
}

/**
 * Renders nothing: `RImage` reads the text of its `<alt>` child into the
 * `alt` attribute, so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RAlt() {
  return null;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement|null}
 */
export function RImagemap({ children, dataLoc }) {
  const mapName = React.useId();
  const areaName = MAPPED_AREA_NAME;
  const imageChild = ditaElementChildOfType(children, RImage);
  const areas = ditaElementChildrenOfType(children, RArea)
    .map((child, index) => {
      const parsed = parseImagemapArea(child.props, areaName);
      if (!parsed) return null;
      return <area key={`area-${index}`} {...parsed} />;
    })
    .filter(Boolean);

  if (!imageChild) return null;

  return (
    <figure data-loc={dataLoc}>
      {React.cloneElement(imageChild, {
        placement: 'break',
        useMap: `#${mapName}`,
      })}
      {areas.length > 0 && <map name={mapName}>{areas}</map>}
    </figure>
  );
}

/**
 * Renders a fragment (no DOM element), so `dataLoc` is accepted and ignored.
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RArea({ children }) {
  return <>{children}</>;
}

/**
 * Renders nothing (projected into the enclosing `<map>`'s `<area>`), so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RShape() {
  return null;
}

/**
 * Renders nothing (projected into the enclosing `<map>`'s `<area>`), so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RCoords() {
  return null;
}

/**
 * The CSS length of an image or media `@width` and `@height`. The video and
 * audio lengths use the units of the image
 * ([`<video>`](https://dita-lang.org/2.0/dita/langRef/base/video)).
 *
 * @param {string|number|undefined} value Authored image or media length.
 * @returns {string|null} The CSS length, or null for an empty or unknown value.
 */
export function cssLength(value) {
  const match = IMAGE_LENGTH.exec(String(value ?? '').trim());
  return match ? `${match[1]}${(match[2] ?? 'px').toLowerCase()}` : null;
}

/**
 * Tallest inline image, in CSS pixels, that sits on a line of text. The style
 * sheet caps an inline image to the line, so a taller picture renders as a block.
 */
const LINE_IMAGE_MAX_HEIGHT = 32;

// DITA-OT has no string for these, because the `html5` output writes no
// placeholder and no name of an image map area: they are English.
const IMAGE_NOT_AVAILABLE = 'Image not available';
const MAPPED_AREA_NAME = 'Mapped area';

/** An image no larger than this on each side, in pixels, is an icon: a figure does not frame it. */
const SMALL_IMAGE_MAX_SIDE = 48;

/** Image `@align` values ([`<image>`](https://dita-lang.org/2.0/dita/langRef/base/image)). */
const IMAGE_ALIGN_VALUES = new Set(['left', 'center', 'right']);

/** Units of the image `@width` and `@height` ([`<image>`](https://dita-lang.org/2.0/dita/langRef/base/image)). */
const IMAGE_LENGTH = /^(\d+(?:\.\d+)?|\.\d+) ?(cm|em|in|mm|pc|pt|px)?$/i;

/** The `@frame` values that draw a line ([`@frame`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes)). */
const FRAMED_SIDES = new Set(['all', 'top', 'bottom', 'topbot', 'sides']);

/**
 * An image that reserves its box when it knows its size.
 *
 * An image of unknown size is marked `data-pending` until it loads, and the
 * style sheet gives it a column-width box. After the load, the image gets its
 * natural width and aspect ratio; an authored size still wins.
 *
 * The browser can load the image, or fail to load it, before the page script
 * hydrates the page. React does not replay these events, so an effect reads
 * the state of the image after the hydration.
 *
 * @param {{ src: string, alt: string, id?: string, style?: React.CSSProperties, className: string,
 *   scale: number|null, inline: boolean, useMap?: string, dataLoc?: string, onFail: (src: string) => void }} props
 *   `style` is the size `@width` or `@height` sets, and `scale` the factor of `@scale`, or null.
 *   `inline` is true for an image that is not `placement="break"`.
 * @returns {React.ReactElement}
 */
function LoadingImage({ src, alt, id, style, className, scale, inline, useMap, dataLoc, onFail }) {
  const ref = useRef(/** @type {HTMLImageElement|null} */ (null));
  const [loaded, setLoaded] = useState(/** @type {{ width: number, height: number }|null|undefined} */ (undefined));
  const known = loaded ?? undefined;
  const box = scale === null ? knownImageBox(known, inline, style) : scaledImageBox(known, inline, scale);
  useEffect(() => {
    const image = ref.current;
    if (!image?.complete || !image.currentSrc) return undefined;
    if (image.naturalWidth > 0) {
      setLoaded(naturalSizeOf(image));
      return undefined;
    }
    // A broken image and an SVG with no intrinsic size both report a width of 0; only the broken one fails to decode.
    let current = true;
    image.decode().then(() => current && setLoaded(null), () => current && onFail(src));
    return () => {
      current = false;
    };
  }, [src, onFail]);
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      id={id}
      style={box ? { ...box.style, ...style } : style}
      className={imageBoxClassName(className, box)}
      useMap={useMap}
      loading={useMap ? undefined : 'lazy'}
      data-pending={box || loaded !== undefined ? undefined : ''}
      data-loading={loaded !== undefined ? undefined : ''}
      data-loc={dataLoc}
      onLoad={(event) => setLoaded(naturalSizeOf(event.currentTarget))}
      onError={() => onFail(src)}
    />
  );
}

/**
 * @param {string} className Classes of the image.
 * @param {{ large: boolean, small: boolean }|null} box Box of an image of known size, or null.
 * @returns {string} The classes, with `image-large` for a picture taller than a line and
 *   `image-small` for an icon.
 */
function imageBoxClassName(className, box) {
  return [className, box?.large && 'image-large', box?.small && 'image-small'].filter(Boolean).join(' ');
}

/**
 * The box of an image of known size. A line image gets its height, so the cap
 * of the style sheet to the line height scales its width too. An inline image
 * taller than a line, at its authored size if it has one, is large: it gets its
 * own line. Another image gets the width at which it fits the column and the
 * height cap of the style sheet, so the box is as wide as the picture.
 *
 * @param {{ width: number, height: number }|undefined} size Intrinsic size, if known.
 * @param {boolean} inline True for an image that is not `placement="break"`.
 * @param {React.CSSProperties|undefined} authored The authored size, if any (`imageSize`).
 * @returns {{ style: React.CSSProperties, large: boolean, small: boolean }|null} Null for an unknown size.
 */
function knownImageBox(size, inline, authored) {
  if (!size) return null;
  // `auto` applies the ratio to the content box, so the padding of a figure frame does not change it.
  const aspectRatio = `auto ${size.width} / ${size.height}`;
  const large = shownHeight(size, authored) > LINE_IMAGE_MAX_HEIGHT;
  const small = isIcon(size);
  if (inline && !authored && !large) {
    return { style: { height: `${size.height}px`, aspectRatio }, large, small };
  }
  // No percentage here: inside a shrink-to-fit figure it would count as 0 and collapse the
  // figure. The `max-width: 100%` of the style sheet fits the image to the column.
  const heightCapWidth = `calc(var(--wh-image-max-height) * ${size.width} / ${size.height})`;
  return { style: { width: `min(${size.width}px, ${heightCapWidth})`, aspectRatio }, large: inline && large, small };
}

/**
 * The box of an image with `@scale`. The scale sizes the picture only, so a
 * figure frame keeps its padding and border.
 *
 * @param {{ width: number, height: number }|undefined} size Intrinsic size, if known.
 * @param {boolean} inline True for an image that is not `placement="break"`.
 * @param {number} scale The factor of `@scale`.
 * @returns {{ style: React.CSSProperties, large: boolean, small: boolean }|null} Null for an unknown size.
 */
function scaledImageBox(size, inline, scale) {
  if (!size) return null;
  return {
    style: { width: `${size.width * scale}px`, aspectRatio: `auto ${size.width} / ${size.height}` },
    large: inline && size.height * scale > LINE_IMAGE_MAX_HEIGHT,
    small: isIcon(size),
  };
}

/**
 * @param {{ width: number, height: number }} size Intrinsic size.
 * @returns {boolean} True for an icon, which a figure does not frame.
 */
function isIcon(size) {
  return size.width <= SMALL_IMAGE_MAX_SIDE && size.height <= SMALL_IMAGE_MAX_SIDE;
}

/**
 * @param {{ width: number, height: number }} size Intrinsic size.
 * @param {React.CSSProperties|undefined} authored The authored size, if any (`imageSize`).
 * @returns {number} The height the image shows at, in pixels. A length in
 *   another unit than `px` counts as the intrinsic height.
 */
function shownHeight(size, authored) {
  const height = pixels(authored?.height);
  const width = pixels(authored?.width);
  if (height !== null) return height;
  return width === null ? size.height : (width * size.height) / size.width;
}

/**
 * @param {string|number|undefined} length A CSS length.
 * @returns {number|null} Its value for a length in `px`, else null.
 */
function pixels(length) {
  return typeof length === 'string' && length.endsWith('px') ? parseFloat(length) : null;
}

/**
 * @param {HTMLImageElement} image The loaded image. An SVG with no intrinsic size reports 0.
 * @returns {{ width: number, height: number }|null} Its natural size, or null when it has none.
 */
function naturalSizeOf(image) {
  return image.naturalWidth > 0 && image.naturalHeight > 0 ? { width: image.naturalWidth, height: image.naturalHeight } : null;
}

/**
 * The source of a blocked image, kept for the reader who inspects the page.
 * The element has no `src`, so the blocked host receives no request.
 *
 * @param {{ src: string, alt: string }} props `src` is empty for an image that is not blocked.
 * @returns {React.ReactElement|null}
 */
function BlockedImageSource({ src, alt }) {
  return src ? <img hidden alt={alt} data-blocked-src={src} /> : null;
}

/**
 * @param {boolean} isBlockPlacement True for `placement="break"`.
 * @param {string|undefined} align Authored `@align`; it applies to a break image only.
 * @param {string|null} sizeClassName Class of the image size.
 * @returns {string}
 */
function imageClassName(isBlockPlacement, align, sizeClassName) {
  return [
    'image',
    isBlockPlacement ? 'break' : 'inline',
    isBlockPlacement && IMAGE_ALIGN_VALUES.has(align ?? '') ? `image-align-${align}` : null,
    sizeClassName,
  ].filter(Boolean).join(' ');
}

/**
 * The alternate text of an image: its `<alt>` child, else its `@alt`.
 *
 * DITA 2.0 removed `@alt` from `<image>`; a DITA 1.x topic still carries it.
 *
 * @param {string|undefined} altAttribute Authored `@alt`.
 * @param {React.ReactNode} children Rendered children of the image.
 * @returns {string}
 */
function imageAltText(altAttribute, children) {
  const altChild = React.Children.toArray(children).find((child) => {
    const node = topicNodeOf(child);
    return node !== null && DitaClass.of(node).hasToken('topic/alt');
  });
  const childText = altChild ? extractNodeText(altChild) : '';
  return (childText || altAttribute || '').replace(/\s+/g, ' ').trim();
}

/**
 * The CSS size of an image from its `@width`, `@height`, `@scale`, and `@scalefit`.
 *
 * [`<image>`](https://dita-lang.org/2.0/dita/langRef/base/image): a size is "a
 * real number expressed in decimal notation, optionally followed by a unit of
 * measure ... The default unit is px". "If a height value is specified and no
 * width value is specified, processors SHOULD scale the width by the same
 * factor as the height". `@scale` "Specifies a percentage ... a value of 100
 * implies that the image should be presented at its intrinsic size. If a value
 * has been specified for the `@height` or `@width` attribute (or both), the
 * `@scale` attribute is ignored". With `scalefit="yes"` "the image is scaled by
 * the same factor in both dimensions, so that the graphic will just fit within
 * the available height or width".
 *
 * @param {{ width?: string, height?: string, scale?: string, scalefit?: string }} attributes
 * @returns {{ style: React.CSSProperties|undefined, className: string|null, scale: number|null }}
 *   `scale` is the factor of `@scale`. `LoadingImage` applies it to the intrinsic size.
 */
function imageSize({ width, height, scale, scalefit }) {
  const cssWidth = cssLength(width);
  const cssHeight = cssLength(height);
  if (cssWidth || cssHeight) {
    return { style: { width: cssWidth ?? 'auto', height: cssHeight ?? 'auto' }, className: 'image-sized', scale: null };
  }
  const factor = imageScale(scale);
  if (factor !== null) return { style: undefined, className: 'image-sized', scale: factor };
  return { style: undefined, className: scalefit === 'yes' ? 'image-scalefit' : null, scale: null };
}

/**
 * @param {string|undefined} scale Authored `@scale`.
 * @returns {number|null} The scale factor, or null when the image keeps its intrinsic size.
 */
function imageScale(scale) {
  const percent = positiveInt(scale);
  return percent && percent !== 100 ? percent / 100 : null;
}

/**
 * Move the `desc` children of a figure into its caption.
 *
 * @param {React.ReactNode} children Rendered children of the figure.
 * @returns {React.ReactNode} The children, with the title wrapped in the
 *   provider of the description, or with one caption that holds the description.
 */
function withDescInCaption(children) {
  const parts = React.Children.toArray(children);
  const descs = parts.filter((child) => isDitaElementChild(child) && ditaComponentOf(child) === RDesc);
  if (descs.length === 0) return children;
  const rest = parts.filter((child) => !descs.includes(child));
  const titleIndex = rest.findIndex((child) => isDitaElementChild(child) && ditaComponentOf(child) === RTitle);
  if (titleIndex < 0) {
    const descContent = descs.map((desc) => (isDitaElementChild(desc) ? desc.props.children : null));
    return [<figcaption key="figdesc" className="figdesc">{descContent}</figcaption>, ...rest];
  }
  return rest.map((child, index) => (index === titleIndex
    ? <FigureDescContext.Provider key="title" value={descs}>{child}</FigureDescContext.Provider>
    : child));
}

/**
 * "`@frame` ... Specifies which portion of a border surrounds the element"
 * ([`@frame`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes)).
 * The style sheet draws the lines around the whole figure, the caption included.
 *
 * @param {string|undefined} frame Authored `@frame`.
 * @returns {string|undefined} The sides that have a line, or nothing for `none`.
 */
function figureFrame(frame) {
  return FRAMED_SIDES.has(frame ?? '') ? frame : undefined;
}

/**
 * `@expanse` `page` places the element on the page margin, and `spread` means
 * `page` where an output has no spreads
 * ([`@expanse`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes)).
 * The style sheet gives such a figure the breakout width of a wide table.
 *
 * @param {string|undefined} expanse Authored `@expanse`.
 * @returns {'page'|undefined}
 */
function pageWideExpanse(expanse) {
  return expanse === 'page' || expanse === 'spread' ? 'page' : undefined;
}

/**
 * Read one `<area>` of an image map into the `<area>` attributes HTML needs.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/types').DitaElementProps} areaProps Props of the rendered `<area>` child.
 * @param {string} areaName The `alt` of an area that has no label.
 * @returns {{ shape: string, coords: string, href: string, alt: string, title?: string }|null}
 *   The attributes, or null when the hotspot is incomplete or its target is unsafe.
 */
function parseImagemapArea(areaProps, areaName) {
  const children = areaProps.children;
  const xrefNode = ditaElementChildOfType(children, RXref);
  const shape = childElementText(children, RShape).toLowerCase();
  const coords = childElementText(children, RCoords);
  const authoredHref = typeof areaProps.href === 'string' ? areaProps.href : xrefNode?.props?.href;
  const href = RenderSecurityPolicy.allowedLinkHref(authoredHref);

  if (!shape || !coords || !href) return null;
  const ariaLabel = areaProps.alt || areaProps.title || extractNodeText(xrefNode?.props?.children);
  return {
    shape,
    coords,
    href,
    alt: areaProps.alt || ariaLabel || areaName,
    title: areaProps.title || ariaLabel || undefined,
  };
}

/**
 * Read the text of the first child rendered by one DITA element component.
 *
 * @param {import('react').ReactNode} children React children of the parent.
 * @param {import('react').ElementType} component The child's component.
 * @returns {string} The child's text, or an empty string when there is no such child.
 */
function childElementText(children, component) {
  const child = ditaElementChildOfType(children, component);
  return child ? extractNodeText(child.props.children) : '';
}
