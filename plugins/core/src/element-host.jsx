/**
 * The element host: the attributes that apply to any DITA element, which the
 * walk puts on the HTML element that its component renders. They are the
 * language, the direction, the DITAVAL flag style, and the `dita-after-text`
 * mark of a block that follows phrasing content. The host also gives the
 * generated text that `core` XSLT wrote on the element to its component
 * (`generated-text.js`).
 *
 * [`@dir`](https://dita-lang.org/2.0/dita/langRef/attributes/universalAttributes)
 * "Identifies or overrides the text directionality", and `@xml:lang`
 * "Specifies the language and optional locale of the content that is contained
 * in an element". The `html5` transtype writes them as HTML `dir` and `lang` on
 * the element that it writes.
 *
 * The DITAVAL flagging of DITA-OT marks a flagged element with
 * `ditaval-startprop` children that hold the `<prop>` or `<revprop>` rule. The
 * `html5` transtype puts the colours of the rule on the flagged element as a
 * style, and its `@style` tokens as `flag__style--*` classes.
 * [`<prop>`](https://dita-lang.org/2.0/dita/langRef/ditaval/ditaval-prop) names
 * the colours and the style tokens.
 *
 * A component returns its own HTML element, so the walk renders it through a
 * host wrapper that sets the attributes on the first HTML element of the
 * output. The wrapper calls the component as a function, so the hooks of the
 * component keep their order.
 */

import { Fragment, cloneElement, createElement, isValidElement } from 'react';

import { holdsNoPhrasing } from './content-model.js';
import { generatedTextOf, withGeneratedText } from './generated-text.js';

/**
 * @typedef {import('./types.js').DitaElementComponent} DitaElementComponent
 * @typedef {import('./topic-tree.js').ElementNode} ElementNode
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 */

/**
 * The HTML attributes that the host puts on the element.
 *
 * @typedef {object} HostAttributes
 * @property {string|undefined} lang HTML `lang`.
 * @property {'ltr'|'rtl'|undefined} dir HTML `dir`.
 * @property {boolean} override True for `lro` and `rlo`, which override the
 *   Unicode Bidirectional Algorithm.
 * @property {string|undefined} className Flag classes and the `dita-after-text` mark.
 * @property {import('react').CSSProperties|undefined} style Flag colours.
 * @property {import('./generated-text.js').GeneratedText|undefined} text The generated text that
 *   `html5-generated-text.xsl` wrote on the element, which the host gives to the
 *   component and to the elements under it.
 */

/** @typedef {import('./types.js').DitaElementProps} ComponentProps */

/**
 * A function component that the wrapper can call.
 *
 * @typedef {(props: ComponentProps) => import('react').ReactNode} CallableComponent
 */

/**
 * The props of an HTML element that this module reads and sets.
 *
 * @typedef {object} HtmlElementProps
 * @property {string} [lang]
 * @property {string} [dir]
 * @property {string} [className]
 * @property {import('react').CSSProperties} [style]
 * @property {import('react').ReactNode} [children]
 */

/** @type {ReadonlyMap<string, 'ltr'|'rtl'>} HTML `dir` for each DITA `@dir` value. */
const HTML_DIR = new Map([['ltr', 'ltr'], ['rtl', 'rtl'], ['lro', 'ltr'], ['rlo', 'rtl']]);

/** A colour name or hex code. Anything else would write authored CSS. */
const FLAG_COLOR = /^(#[0-9a-f]{3,8}|[a-z]+)$/i;

/** A style token that can be part of a class name. */
const STYLE_TOKEN = /^[\w-]+$/;

/** @type {WeakMap<object, CallableComponent>} The host wrapper of each component type. */
const HOST_BY_COMPONENT = new WeakMap();

/** @type {WeakMap<object, DitaElementComponent>} The component that each host wrapper calls. */
const COMPONENT_BY_HOST = new WeakMap();

/** The keys of a `memo` or `forwardRef` object that are React internals, not statics of the component. */
const REACT_TYPE_KEYS = new Set(['$$typeof', 'type', 'render', 'compare', 'displayName']);

/** The `$$typeof` mark of a `memo` and of a `forwardRef`. */
const MEMO_TYPE = Symbol.for('react.memo');
const FORWARD_REF_TYPE = Symbol.for('react.forward_ref');

/** @type {WeakMap<Function, CallableComponent>} The function component of each `forwardRef` render function. */
const FORWARD_REF_HOSTS = new WeakMap();

/** The `$$typeof` marks of a context provider and a context consumer, in React 18 and React 19. */
const CONTEXT_TYPES = new Set([Symbol.for('react.provider'), Symbol.for('react.context'), Symbol.for('react.consumer')]);

/** The attribute that marks a flag marker moved into the first or last child of its element. */
const MOVED_MARKER = '__flagMarkerMoved';

/** Table parts that render no content of their own, so a marker cannot move into them. */
const CONTENTLESS_TAGS = new Set(['colspec', 'spanspec']);

/**
 * The children of each flagged container with its markers moved, by element, so
 * the moved children keep their identity across renders.
 *
 * @type {WeakMap<ElementNode, TopicNode[]>}
 */
const PLACED_CHILDREN = new WeakMap();

/**
 * The children that an element renders, with its flag markers where HTML
 * accepts them.
 *
 * A marker renders a `<span>`. A table part or a list accepts no `<span>` as a
 * direct child, so the start markers move to the start of the first child
 * element, and the end markers to the end of the last one. The element itself
 * keeps the flag style. A moved marker does not flag the child again.
 *
 * @param {ElementNode} node Element node.
 * @param {TopicNode[]} children Its children, as the walk renders them.
 * @returns {TopicNode[]}
 */
export function flagMarkersPlaced(node, children) {
  if (!children?.some(isFlagMarker) || !holdsNoPhrasing(node)) {
    return children;
  }
  const placed = PLACED_CHILDREN.get(node) ?? moveMarkersInside(children);
  PLACED_CHILDREN.set(node, placed);
  return placed;
}

/**
 * The host attributes of an element, or null when it has none.
 *
 * @param {ElementNode} node Element node.
 * @param {boolean} [afterPhrasing] True for a block that follows phrasing
 *   content: it gets the `dita-after-text` class (`followsPhrasing`).
 * @returns {HostAttributes|null}
 */
export function hostAttributesOf(node, afterPhrasing = false) {
  const lang = node.attrs?.['xml:lang'] || undefined;
  const dir = HTML_DIR.get(node.attrs?.dir ?? '');
  const flag = flagOf(node.children);
  const className = [flag?.className, afterPhrasing ? 'dita-after-text' : ''].filter(Boolean).join(' ');
  const text = generatedTextOf(node.attrs?.__generatedText);
  if (![lang, dir, flag, className, text].some(Boolean)) {
    return null;
  }
  const override = node.attrs?.dir === 'lro' || node.attrs?.dir === 'rlo';
  return { lang, dir, override, style: flag?.style, className: className || undefined, text };
}

/**
 * The component and the props that render an element with its host
 * attributes. A component that the wrapper cannot call (a class) stays as it is.
 *
 * @template {ComponentProps} P
 * @param {DitaElementComponent} Component The component of the element.
 * @param {P} props Its props.
 * @param {HostAttributes|null} host The host attributes of the element.
 * @returns {{ Component: DitaElementComponent|CallableComponent, props: P & { whHost?: HostAttributes } }}
 */
export function withHostAttributes(Component, props, host) {
  const callable = host ? callableOf(Component, null) : null;
  if (!host || !callable) {
    return { Component, props };
  }
  return { Component: hostFor(Component, callable), props: { ...props, whHost: host } };
}

/**
 * @param {DitaElementComponent|string} type The type of a rendered element.
 * @returns {DitaElementComponent|string} The component that a host wrapper calls, or the type itself.
 */
export function unwrappedHost(type) {
  return typeof type === 'string' ? type : COMPONENT_BY_HOST.get(type) ?? type;
}

/**
 * @param {TopicNode[]} children Children of a container that holds no phrasing.
 * @returns {TopicNode[]} The children without the markers, with the markers
 *   moved into the first and the last child element.
 */
function moveMarkersInside(children) {
  const markers = children.filter(isFlagMarker);
  const starts = markers.filter((marker) => marker.tag === 'ditaval-startprop').map(movedMarker);
  const ends = markers.filter((marker) => marker.tag === 'ditaval-endprop').map(movedMarker);
  /** @type {TopicNode[]} */
  const rest = children.filter((child) => !isFlagMarker(child));
  const elements = rest.filter((child) => isElement(child) && !CONTENTLESS_TAGS.has(child.tag));
  const first = elements[0];
  const last = elements[elements.length - 1];
  return rest.map((child) => {
    if (!isElement(child) || (child !== first && child !== last)) {
      return child;
    }
    const before = child === first ? starts : [];
    const after = child === last ? ends : [];
    return { ...child, children: [...before, ...(child.children ?? []), ...after] };
  });
}

/**
 * @param {ElementNode} marker Flag marker.
 * @returns {ElementNode} The marker, marked as moved.
 */
function movedMarker(marker) {
  return { ...marker, attrs: { ...marker.attrs, [MOVED_MARKER]: 'true' } };
}

/**
 * The flag classes and colours of the start markers of an element. DITA-OT
 * puts the marker of the rule that wins first, so its colour wins.
 *
 * @param {TopicNode[]|undefined} children Children of the element.
 * @returns {{ className: string, style: import('react').CSSProperties }|null}
 */
function flagOf(children) {
  const rules = startMarkers(children)
    .map((marker) => marker.children?.find(isElement))
    .filter(isElement);
  if (!rules.length) {
    return null;
  }
  const classes = rules.flatMap(flagClasses);
  const color = rules.map((rule) => rule.attrs?.color).find(isFlagColor);
  const backgroundColor = rules.map((rule) => rule.attrs?.backcolor).find(isFlagColor);
  const backcolor = backgroundColor ? ['flag--backcolor'] : [];
  return { className: [...new Set([...classes, ...backcolor])].join(' '), style: { color, backgroundColor } };
}

/**
 * @param {TopicNode[]|undefined} children Children of an element.
 * @returns {ElementNode[]} The `ditaval-startprop` markers at the start of the children.
 */
function startMarkers(children) {
  /** @type {ElementNode[]} */
  const leading = [];
  for (const child of children ?? []) {
    if (isStartMarker(child)) {
      leading.push(child);
    } else if (!isSkippedAtStart(child)) {
      break;
    }
  }
  return leading;
}

/**
 * @param {TopicNode|undefined} node A node.
 * @returns {node is ElementNode} True for a flag marker, moved in from a parent or not. The
 *   element host removes the marker, so it renders nothing where it stands.
 */
export function isFlagMarker(node) {
  return isElement(node) && (node.tag === 'ditaval-startprop' || node.tag === 'ditaval-endprop');
}

/**
 * @param {TopicNode} node A node.
 * @returns {node is ElementNode} True for a start marker that the element itself owns.
 */
function isStartMarker(node) {
  return isFlagMarker(node) && !node.attrs?.[MOVED_MARKER] && node.tag === 'ditaval-startprop';
}

/**
 * @param {TopicNode} node A node.
 * @returns {boolean} True for whitespace and for a marker moved in from the parent.
 */
function isSkippedAtStart(node) {
  return node.kind === 'text' ? !node.value.trim() : isElement(node) && Boolean(node.attrs?.[MOVED_MARKER]);
}

/**
 * @param {ElementNode} rule The `<prop>` or `<revprop>` of one marker.
 * @returns {string[]} Its classes. `@changebar` of a `<revprop>` "Specifies a
 *   color, style, or character to be used for rendering a change bar"; the
 *   reader sees one bar style.
 */
function flagClasses(rule) {
  const styles = String(rule.attrs?.style ?? '').split(/\s+/).filter((token) => STYLE_TOKEN.test(token));
  const changebar = rule.tag === 'revprop' && rule.attrs?.changebar ? ['flag--changebar'] : [];
  return [...styles.map((token) => `flag__style--${token}`), ...changebar];
}

/**
 * @param {string|undefined} value Authored colour.
 * @returns {value is string}
 */
function isFlagColor(value) {
  return FLAG_COLOR.test(value ?? '');
}

/**
 * @param {TopicNode|undefined} node A node.
 * @returns {node is ElementNode}
 */
function isElement(node) {
  return node?.kind === 'element';
}

/**
 * @param {DitaElementComponent} type A component: a function, a `memo`, or a `forwardRef`.
 * @param {CallableComponent} Component The function that renders it (`callableOf`).
 * @returns {CallableComponent} Its host wrapper. A parent that reads the component of a child gets the type back
 *   (`unwrappedHost`).
 */
function hostFor(type, Component) {
  const identity = COMPONENT_BY_HOST.get(type) ?? type;
  const existing = HOST_BY_COMPONENT.get(identity);
  if (existing) {
    return existing;
  }
  /**
   * @param {ComponentProps} props Component props and the host attributes.
   * @returns {import('react').ReactElement}
   */
  const host = function ElementHost({ whHost, ...componentProps }) {
    // The component itself reads the generated text, so the provider is above it.
    return withGeneratedText(whHost?.text, createElement(HostedElement, { Component, componentProps, whHost }));
  };
  // The statics of the component, such as `ditaTag`, stay readable through the wrapper.
  for (const [name, value] of Object.entries(identity)) {
    if (!REACT_TYPE_KEYS.has(name)) Reflect.set(host, name, value);
  }
  COMPONENT_BY_HOST.set(host, identity);
  HOST_BY_COMPONENT.set(identity, host);
  return host;
}

/**
 * The output of a component, with the host attributes on its first HTML elements.
 *
 * @param {{ Component: CallableComponent, componentProps: ComponentProps, whHost?: HostAttributes }} props
 *   The component, its props, and the host attributes.
 * @returns {import('react').ReactElement}
 */
function HostedElement({ Component, componentProps, whHost }) {
  const output = Component(componentProps);
  return createElement(Fragment, null, whHost ? applyHost(output, whHost) : output);
}

/**
 * Set the host attributes on the first HTML elements of a rendered tree.
 *
 * A fragment or a context provider passes them to its children. A function
 * component element gets a host wrapper of its own. An element that already
 * states `lang` or `dir` keeps its own value.
 *
 * @param {import('react').ReactNode} node Rendered output.
 * @param {HostAttributes} host Host attributes.
 * @returns {import('react').ReactNode}
 */
function applyHost(node, host) {
  if (Array.isArray(node)) {
    return node.map((child) => applyHost(child, host));
  }
  if (!isValidElement(node)) {
    return node;
  }
  // The props of a rendered element are the props that its creator gave; this
  // module reads only the HTML attributes among them.
  const element = /** @type {import('react').ReactElement<HtmlElementProps>} */ (node);
  const { type } = element;
  if (typeof type === 'string') {
    return cloneElement(element, htmlAttributes(element.props, host));
  }
  if (type === Fragment || isContextType(type)) {
    return cloneElement(element, {}, applyHost(element.props.children, host));
  }
  const callable = callableOf(type, element);
  if (callable) {
    return createElement(hostFor(type, callable), { ...element.props, key: element.key ?? undefined, whHost: host });
  }
  return element;
}

/**
 * The function that renders an element type, so a host wrapper can call it: a
 * function component, the component in a `memo`, or the render function of a
 * `forwardRef` that gets no ref. A class component has no such function.
 *
 * @param {import('react').ElementType} type The type of a rendered element.
 * @param {import('react').ReactElement|null} element The rendered element, or null for an element of the walk.
 * @returns {CallableComponent|null} The function, or null.
 */
function callableOf(type, element) {
  if (isCallableComponent(type)) {
    return type;
  }
  if (typeof type !== 'object' || type === null) {
    return null;
  }
  // A `memo` and a `forwardRef` are objects with a React type mark, which no type of React names.
  const mark = Reflect.get(type, '$$typeof');
  const inner = Reflect.get(type, mark === MEMO_TYPE ? 'type' : 'render');
  if (mark === MEMO_TYPE && (isCallableComponent(inner) || (typeof inner === 'object' && inner !== null))) {
    return callableOf(inner, element);
  }
  if (mark === FORWARD_REF_TYPE && typeof inner === 'function' && !(element && hasRef(element))) {
    return forwardRefHost(inner);
  }
  return null;
}

/**
 * @param {import('react').ReactElement} element A rendered element.
 * @returns {boolean} True when the creator gave the element a ref. React 19 keeps it in the props.
 */
function hasRef(element) {
  const props = /** @type {{ ref?: unknown }} */ (element.props);
  return props.ref != null || Reflect.get(element, 'ref') != null;
}

/**
 * @param {(props: ComponentProps, ref: null) => import('react').ReactNode} render The render function of a `forwardRef`.
 * @returns {CallableComponent} A function component that calls it with no ref.
 */
function forwardRefHost(render) {
  const known = FORWARD_REF_HOSTS.get(render);
  if (known) {
    return known;
  }
  /** @type {CallableComponent} */
  const component = (props) => render(props, null);
  FORWARD_REF_HOSTS.set(render, component);
  return component;
}

/**
 * @param {HtmlElementProps} props Props of an HTML element.
 * @param {HostAttributes} host Host attributes.
 * @returns {HtmlElementProps} The attributes to add.
 */
function htmlAttributes(props, host) {
  /** @type {HtmlElementProps} */
  const added = {
    lang: props.lang ?? host.lang,
    dir: props.dir ?? host.dir,
    className: [props.className, host.className].filter(Boolean).join(' ') || undefined,
  };
  /** @type {import('react').CSSProperties|null} */
  const bidi = props.dir === undefined && host.override ? { unicodeBidi: 'bidi-override' } : null;
  if (host.style || bidi) {
    added.style = { ...host.style, ...props.style, ...bidi };
  }
  return added;
}

/**
 * @param {import('react').ElementType|DitaElementComponent} type React element type.
 * @returns {type is CallableComponent} True for a function component that is not a class.
 */
function isCallableComponent(type) {
  return typeof type === 'function' && !type.prototype?.isReactComponent;
}

/**
 * @param {import('react').ElementType} type React element type.
 * @returns {boolean} True for a context provider or consumer. React 18 marks a
 *   provider `react.provider` and a consumer `react.context`; React 19 marks the
 *   context, which is its own provider, `react.context` and a consumer `react.consumer`.
 */
function isContextType(type) {
  return typeof type === 'object' && type !== null && CONTEXT_TYPES.has(Reflect.get(type, '$$typeof'));
}
