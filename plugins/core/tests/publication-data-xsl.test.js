/**
 * `publication-data.xsl` on a small resolved map, with the Saxon and the
 * catalog of a DITA-OT install. The stylesheet imports the `html5` transtype,
 * so the test needs DITA-OT and Java. It runs when `DITA_OT_HOME` names a
 * DITA-OT install and `JAVA_HOME` names a Java install, and is skipped
 * otherwise.
 */

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { removeTempRepository, writeTempRepository } from '../../../tests/util/temp-repository.js';

const DITA_OT_HOME = process.env.DITA_OT_HOME || '';
const JAVA_HOME = process.env.JAVA_HOME || '';
const STYLESHEET = path.resolve(__dirname, '../dita-ot/xsl/publication-data.xsl');

const MAP = `<map class="- map/map "><title class="- topic/title ">Guide</title>
  <topicref class="- map/topicref " href="topics/a.dita" navtitle="A">
    <topicmeta class="- map/topicmeta "><shortdesc class="- map/shortdesc ">Install
      the tool.</shortdesc></topicmeta>
    <topicref class="- map/topicref " href="../resources/manual.pdf" format="pdf" navtitle="Manual"/>
  </topicref>
  <topicref class="- map/topicref " href="https://example.com/" format="html" scope="external" navtitle="Vendor"/>
</map>`;

const JOB = `<job><files>
  <file uri="doc/guide.ditamap" format="ditamap" input="true"/>
  <file uri="doc/topics/a.dita" format="dita"/>
  <file uri="resources/manual.pdf" format="pdf"/>
</files></job>`;

const describeWithDitaOt = DITA_OT_HOME && JAVA_HOME ? describe : describe.skip;

describeWithDitaOt('publication-data.xsl', () => {
  let root;
  let publication;

  beforeAll(() => {
    root = writeTempRepository({ 'doc/guide.ditamap': MAP, '.job.xml': JOB });
    publication = JSON.parse(execFileSync(path.join(JAVA_HOME, 'bin', 'java'), [
      '-cp', path.join(DITA_OT_HOME, 'lib', '*'),
      'net.sf.saxon.Transform',
      `-catalog:${path.join(DITA_OT_HOME, 'catalog-dita.xml')}`,
      `-s:${path.join(root, 'doc/guide.ditamap')}`,
      `-xsl:${STYLESHEET}`,
      `job.uri=${pathToFileURL(path.join(root, '.job.xml')).href}`,
    ], { encoding: 'utf8' }));
  }, 60000);

  afterAll(() => removeTempRepository(root));

  it('gives each TOC entry the format and the scope of its own topic reference', () => {
    const [topic, vendor] = publication.toc;
    expect(topic).toMatchObject({ title: 'A', href: 'topics/a.dita', format: 'dita', scope: 'local', summary: 'Install the tool.' });
    expect(topic.children[0]).toMatchObject({ title: 'Manual', href: '../resources/manual.pdf', format: 'pdf', scope: 'local' });
    expect(vendor).toMatchObject({ title: 'Vendor', href: 'https://example.com/', format: 'html', scope: 'external' });
    expect(vendor.summary ?? null).toBeNull();
  });

  it('writes a page for the DITA topic only', () => {
    expect(publication.pages).toEqual([{ path: 'topics/a.dita', route: 'topics/a.html', title: 'A' }]);
  });
});
