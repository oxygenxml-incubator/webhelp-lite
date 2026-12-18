/**
 * The site shell of the invented company Halden Systems around the Lumen
 * Router User Guide: the company header, the company footer, a cookie notice,
 * and a product portal as the landing page.
 *
 * Every class that starts with `hs-` has its rule in `brand-shell.css`.
 */

import { useEffect, useState } from 'react';
import { PartLink, Reading, StaticDefault, usePublication, useToc } from '@oxygenxml/webhelp-lite/skin';

const SITE = 'https://example.com';

const PRODUCT_LINKS = [
  { label: 'Routers', href: `${SITE}/products/routers` },
  { label: 'Mesh Wi-Fi', href: `${SITE}/products/mesh` },
  { label: 'Accessories', href: `${SITE}/products/accessories` },
  { label: 'Community', href: `${SITE}/community` },
];

const FOOTER_COLUMNS = [
  {
    title: 'Products',
    links: [
      { label: 'Lumen Router', href: `${SITE}/products/lumen-router` },
      { label: 'Lumen Mesh', href: `${SITE}/products/mesh` },
      { label: 'Accessories', href: `${SITE}/products/accessories` },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Contact support', href: `${SITE}/support/contact` },
      { label: 'Downloads', href: `${SITE}/support/downloads` },
      { label: 'Warranty', href: `${SITE}/support/warranty` },
      { label: 'Security advisories', href: `${SITE}/support/security` },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About Halden', href: `${SITE}/about` },
      { label: 'Careers', href: `${SITE}/careers` },
      { label: 'Press', href: `${SITE}/press` },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'Forum', href: `${SITE}/community` },
      { label: 'Blog', href: `${SITE}/blog` },
      { label: 'Newsletter', href: `${SITE}/newsletter` },
    ],
  },
];

const LEGAL_LINKS = [
  { label: 'Privacy', href: `${SITE}/legal/privacy` },
  { label: 'Terms of use', href: `${SITE}/legal/terms` },
  { label: 'Accessibility', href: `${SITE}/legal/accessibility` },
];

const CONSENT_KEY = 'halden-cookie-consent';
// The footer button and the notice are in different areas, so they talk through a window event.
const REOPEN_EVENT = 'halden-cookie-settings';

/**
 * The topic page: the company header and footer around the default reading layout.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function TopicTemplate() {
  return (
    <StaticDefault.TopicTemplate
      header={<BrandHeader withRailTrigger />}
      footer={<BrandFooter />}
      overlay={<CookieNotice />}
    />
  );
}

/**
 * The landing page: a product hero and one card for each section of the map.
 * The hero holds the heading of the page, so the map title is removed.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function LandingTemplate() {
  return (
    <StaticDefault.LandingTemplate
      header={<BrandHeader />}
      title={null}
      beforeCards={<Hero />}
      cards={<SectionCards />}
      footer={<BrandFooter />}
      overlay={<CookieNotice />}
    />
  );
}

/**
 * The logo mark: a lamp in a rounded square.
 *
 * @returns {import('react').ReactElement} The SVG.
 */
function LogoMark() {
  return (
    <svg className="hs-logo__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path d="M9 23h14" stroke="#10232a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M16 7a7 7 0 0 1 4 12.7V21h-8v-1.3A7 7 0 0 1 16 7z" fill="#10232a" />
      <circle cx="16" cy="14" r="2.4" fill="currentColor" />
    </svg>
  );
}

/**
 * The company header: logo, product links, and the support button. On a topic
 * page it also has the button that opens the table of contents on a small screen.
 *
 * @param {{withRailTrigger?: boolean}} props Whether to draw the drawer button.
 * @returns {import('react').ReactElement} The header.
 */
function BrandHeader({ withRailTrigger = false }) {
  const publication = usePublication();
  return (
    <header className="hs-header wh-print-hidden">
      {withRailTrigger ? <Reading.RailTrigger className="text-fg-chrome hover:bg-surface-chrome-hover hover:text-fg-chrome" /> : null}
      <PartLink href={publication.href} className="hs-logo" aria-label={`Halden Systems: ${publication.mapTitle}`}>
        <LogoMark />
        <span className="hs-logo__name">Halden</span>
        <span className="hs-logo__docs">Docs</span>
      </PartLink>
      <nav className="hs-header__nav" aria-label="Halden Systems">
        {PRODUCT_LINKS.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
      </nav>
      <a className="hs-button" href={`${SITE}/support/contact`}>Contact support</a>
    </header>
  );
}

/**
 * The company footer: link columns, legal links, and the copyright line.
 *
 * @returns {import('react').ReactElement} The footer.
 */
function BrandFooter() {
  return (
    <footer className="hs-footer wh-print-hidden">
      <div className="hs-footer__inner">
        <div className="hs-footer__brand">
          <span className="hs-logo"><LogoMark /><span className="hs-logo__name">Halden Systems</span></span>
          <p>Home networks that stay out of the way.</p>
        </div>
        {FOOTER_COLUMNS.map((column) => (
          <nav key={column.title} className="hs-footer__column" aria-label={column.title}>
            <h2>{column.title}</h2>
            <ul>
              {column.links.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="hs-footer__legal">
        <p>© 2026 Halden Systems. An invented company for a WebHelp Lite example.</p>
        <ul>
          {LEGAL_LINKS.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}
          <li>
            <button type="button" onClick={() => window.dispatchEvent(new Event(REOPEN_EVENT))}>Cookie settings</button>
          </li>
        </ul>
      </div>
    </footer>
  );
}

/**
 * The cookie notice. It renders nothing at build time and in the first
 * hydration render; the effect reads the stored choice and opens it.
 *
 * @returns {import('react').ReactElement|null} The notice, or null.
 */
function CookieNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!readConsent()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(REOPEN_EVENT, reopen);
    return () => window.removeEventListener(REOPEN_EVENT, reopen);
  }, []);

  if (!open) return null;
  const choose = (value) => {
    writeConsent(value);
    setOpen(false);
  };
  return (
    <section className="hs-cookie wh-print-hidden" aria-label="Cookie notice">
      <p>
        We use necessary cookies to make this site work. With your consent, we also use analytics cookies to
        improve the documentation.
      </p>
      <div className="hs-cookie__actions">
        <button type="button" className="hs-cookie__secondary" onClick={() => choose('necessary')}>Necessary only</button>
        <button type="button" className="hs-button" onClick={() => choose('all')}>Accept all</button>
      </div>
    </section>
  );
}

/**
 * The stored cookie choice.
 *
 * @returns {string|null} `all`, `necessary`, or null when the reader did not choose.
 */
function readConsent() {
  try {
    return window.localStorage.getItem(CONSENT_KEY);
  } catch {
    // Storage can be off in a private window. The notice then shows on each page.
    return null;
  }
}

/**
 * Store the cookie choice.
 *
 * @param {string} value `all` or `necessary`.
 */
function writeConsent(value) {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // See readConsent.
  }
}

/**
 * The product hero of the landing page.
 *
 * @returns {import('react').ReactElement} The hero.
 */
function Hero() {
  const { tree } = useToc();
  const first = tree.find((entry) => entry.href);
  return (
    <section className="hs-hero">
      <p className="hs-hero__eyebrow">Halden Systems support</p>
      <h1 className="hs-hero__title">Lumen Router</h1>
      <p className="hs-hero__lede">
        Set up your dual-band Wi-Fi 6 router, keep your home network safe, and fix connection problems.
      </p>
      <div className="hs-hero__actions">
        {first ? <PartLink href={first.href} className="hs-button">Set up your router</PartLink> : null}
        <a className="hs-hero__link" href={`${SITE}/support/downloads`}>Firmware downloads</a>
      </div>
    </section>
  );
}

const SECTION_ICONS = [
  'M4 12h16M12 4v16',
  'M3 9a13 13 0 0 1 18 0M6 12.5a8.5 8.5 0 0 1 12 0M9 16a4 4 0 0 1 6 0M12 19.5h.01',
  'M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z',
  'M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.4-.6-.6-2.4z',
];

/**
 * One card for each top-level section of the map, with its first pages.
 *
 * @returns {import('react').ReactElement} The cards.
 */
function SectionCards() {
  const { tree } = useToc();
  return (
    <ul className="hs-cards">
      {tree.map((entry, index) => (
        <li key={entry.id} className="hs-card">
          <svg className="hs-card__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d={SECTION_ICONS[index % SECTION_ICONS.length]} />
          </svg>
          <h2 className="hs-card__title">
            {entry.href ? <PartLink href={entry.href}>{entry.title}</PartLink> : entry.title}
          </h2>
          {entry.children.length ? (
            <ul className="hs-card__pages">
              {entry.children.filter((child) => child.href).map((child) => (
                <li key={child.id}><PartLink href={child.href}>{child.title}</PartLink></li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
