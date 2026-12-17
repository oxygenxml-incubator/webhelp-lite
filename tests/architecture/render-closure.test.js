/**
 * @jest-environment node
 */

/**
 * The render bundle and the page script run no DITA processing
 * (`docs/architecture/pipeline-graaljs.md`).
 *
 * DITA-OT resolves the content and computes the table of contents, the titles,
 * and the routes. The render parses each resolved topic with `saxes` into the
 * topic tree. The page script hydrates from the same topic tree. So no bundle
 * holds another XML parser, a default attribute table of the DITA grammars, or
 * a module that resolves key references or content references.
 */

import { PAGE_SCRIPT_ENTRY, RENDER_ENTRY, bundle } from '../util/bundles.js';

/** XML parsers other than `saxes`. */
const OTHER_XML_PARSERS = /node_modules\/(?:sax|@xmldom\/xmldom|xmldom|fast-xml-parser|htmlparser2|libxmljs2?|xml2js|parse5)\//;

/** A default attribute table, or a module of DITA processing. */
const DITA_PROCESSING = /default-?attt?s|attribute-defaults|key-?resolver|keyref|conref|dita-processing|map-processing/i;

describe.each([
  ['the render bundle', RENDER_ENTRY, 'server/topic-markup.js'],
  ['the page script', PAGE_SCRIPT_ENTRY, 'core/src/topic-frame.jsx'],
])('%s', (_name, entry, expectedFile) => {
  let files = [];

  beforeAll(async () => {
    ({ files } = await bundle(entry));
  }, 60000);

  it('holds the modules it renders with', () => {
    expect(files.some((file) => file.endsWith(expectedFile))).toBe(true);
  });

  it('holds no XML parser other than saxes', () => {
    expect(files.filter((file) => OTHER_XML_PARSERS.test(file))).toEqual([]);
  });

  it('holds no default attribute table and no DITA processing module', () => {
    expect(files.filter((file) => DITA_PROCESSING.test(file))).toEqual([]);
  });
});
