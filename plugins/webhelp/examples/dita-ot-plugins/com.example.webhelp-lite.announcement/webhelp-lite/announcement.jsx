/**
 * An announcement banner on the landing page, which the reader can close.
 *
 * The module replaces the `LandingTemplate` of the default skin. It renders
 * `StaticDefault.LandingTemplate` with the banner in the `beforeCards` area.
 * The topic pages keep their template, so another plugin can replace the
 * `TopicTemplate`.
 */

import { useState } from 'react';
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

/**
 * The landing page.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function LandingTemplate() {
  return <StaticDefault.LandingTemplate beforeCards={<Announcement />} />;
}

/**
 * The banner.
 *
 * @returns {import('react').ReactElement|null} The banner, or null after the reader closed it.
 */
function Announcement() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="example-announcement" role="note">
      <strong>New:</strong>
      <span>Three DITA-OT plugins customize this site.</span>
      <button type="button" aria-label="Close the announcement" onClick={() => setOpen(false)}>×</button>
    </div>
  );
}
