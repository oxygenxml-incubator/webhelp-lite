/**
 * The host navigation port: the contract a host supplies so that the
 * publication chrome routes with no framework router
 * (`docs/concepts/rendering.md#host-port`).
 *
 * A host builds one {@link HostNavigationPort} and publishes it with
 * {@link HostNavigationProvider}. {@link PublicationLink} is the link of every
 * publication route: its anchor carries the address a reader can copy or open
 * in a new tab, and its click handler navigates through the port.
 */

import { createContext, useContext } from 'react';

/**
 * The fields of a port.
 *
 * @typedef {object} HostNavigationPortFields
 * @property {(routeHref: string) => string} [hrefFor] Address of a route href.
 *   The default is the route href itself.
 * @property {(routeHref: string) => void} navigate Open a route.
 * @property {string} currentHref Route href the reader is on.
 * @property {(title: string) => void} setDocumentTitle Set the document title.
 */

/**
 * The host navigation port. It carries no router object, so a component cannot
 * reach a router method the port does not name.
 */
export class HostNavigationPort {
  /**
   * @param {HostNavigationPortFields} fields The port fields.
   */
  constructor({ hrefFor = (routeHref) => routeHref, navigate, currentHref, setDocumentTitle }) {
    this.hrefFor = hrefFor;
    this.navigate = navigate;
    this.currentHref = currentHref;
    this.setDocumentTitle = setDocumentTitle;
  }
}

/**
 * The port. No default value: a component that reads it outside a provider
 * fails at first render rather than render a dead link.
 *
 * @type {import('react').Context<HostNavigationPort|null>}
 */
export const HostNavigationContext = createContext(null);

/**
 * Publish one host navigation port to a component tree.
 *
 * @param {{value: HostNavigationPort, children?: import('react').ReactNode}} props The port and the tree.
 * @returns {import('react').ReactElement} The provider.
 */
export function HostNavigationProvider({ value, children }) {
  return <HostNavigationContext.Provider value={value}>{children}</HostNavigationContext.Provider>;
}

/**
 * Read the host navigation port.
 *
 * @returns {HostNavigationPort} The port the host supplied.
 * @throws {Error} When no provider is mounted above the caller.
 */
export function useHostNavigation() {
  const port = useContext(HostNavigationContext);
  if (!port) throw new Error('No host navigation port. Mount HostNavigationProvider above this component and give it a HostNavigationPort value.');
  return port;
}

/**
 * The function that opens a publication route, for a customization module that
 * navigates from a script, for example after a key press. The module gets the
 * `navigate` function of the port only, not the port.
 *
 * @returns {(routeHref: string) => void} The function.
 */
export function useNavigate() {
  return useHostNavigation().navigate;
}

/**
 * Whether an href leaves the publication routes: an absolute URL, a
 * protocol-relative URL, a fragment, or an empty href.
 *
 * @param {string|null|undefined} href Href to classify.
 * @returns {boolean} True when the href takes no `navigate` call.
 */
function isExternalHref(href) {
  return !href || href.startsWith('//') || href.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(href);
}

/**
 * Render a publication link. A modified click or a click of another button
 * keeps the browser default, so the reader gets a new tab or a new window.
 *
 * @param {Omit<import('react').AnchorHTMLAttributes<HTMLAnchorElement>, 'href'|'onClick'> & {
 *   href: string,
 *   children?: import('react').ReactNode,
 *   onClick?: ((event: import('react').MouseEvent) => void)|null,
 * }} props The route href, the link content, an extra click handler, and the
 *   anchor attributes to pass through.
 * @returns {import('react').ReactElement} The anchor.
 */
export function PublicationLink({ href, children, onClick = null, ...rest }) {
  const { hrefFor, navigate } = useHostNavigation();
  const external = isExternalHref(href);
  const handleClick = (event) => {
    if (onClick) onClick(event);
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (typeof event.button === 'number' && event.button !== 0);
    if (external || event.defaultPrevented || modified) return;
    event.preventDefault();
    navigate(href);
  };
  return <a href={external ? href : hrefFor(href)} onClick={handleClick} {...rest}>{children}</a>;
}
