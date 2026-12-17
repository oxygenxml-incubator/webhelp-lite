/**
 * The `webhelp-lite.html5-text` Ant target of `build-core.xml` on two
 * glossary groups and a topic in two languages, with the Ant, the Saxon, and the catalog of a DITA-OT
 * install. It runs when `DITA_OT_HOME` names a DITA-OT install and `JAVA_HOME`
 * names a Java install, and is skipped otherwise.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { removeTempRepository, writeTempRepository } from '../../../tests/util/temp-repository.js';

const DITA_OT_HOME = process.env.DITA_OT_HOME || '';
const JAVA_HOME = process.env.JAVA_HOME || '';
const PLUGIN_DIR = path.resolve(__dirname, '../dita-ot');

// The build of the `org.dita.base` plugin defines `dita.catalog`.
const BUILD = `<project name="html5-text-test" default="webhelp-lite.html5-text">
  <xmlcatalog id="dita.catalog">
    <catalogpath path="\${dita.dir}/plugins/org.dita.base/catalog-dita.xml"/>
  </xmlcatalog>
  <import file="\${core.build}"/>
</project>`;

/**
 * A glossary group with a term that refers to the entry of the other group.
 * Each file loads the other one, so one of them is loaded before it is the
 * input of its own transformation, in any order of the Ant file set.
 *
 * @param {string} name The file name without the extension.
 * @param {string} other The file name of the other glossary group.
 * @returns {string} The normalized DITA file.
 */
function glossgroup(name, other) {
  return `<glossgroup id="${name}" class="- topic/topic concept/concept glossgroup/glossgroup ">
  <title class="- topic/title ">${name}</title>
  <glossentry id="entry" class="- topic/topic concept/concept glossentry/glossentry ">
    <glossterm class="- topic/title concept/title glossentry/glossterm ">Term ${name}</glossterm>
    <glossdef class="- topic/abstract concept/abstract glossentry/glossdef ">Definition ${name}</glossdef>
  </glossentry>
  <glossentry id="use" class="- topic/topic concept/concept glossentry/glossentry ">
    <glossterm class="- topic/title concept/title glossentry/glossterm ">Use</glossterm>
    <glossdef class="- topic/abstract concept/abstract glossentry/glossdef ">See <term class="- topic/term " href="${other}.dita#entry" type="glossentry"/>.</glossdef>
  </glossentry>
</glossgroup>`;
}

/** A topic with no `@xml:lang`, which gets the default language, and a note in Traditional Chinese. */
const TOPIC = `<topic id="t" class="- topic/topic ">
  <title class="- topic/title ">T</title>
  <body class="- topic/body "><note class="- topic/note " xml:lang="zh-TW">N</note><p class="- topic/p ">P</p></body>
</topic>`;

/**
 * @param {string} xml A resolved DITA file.
 * @param {string} tag The name of an element of the file.
 * @returns {import('../src/generated-text.js').GeneratedText|null} The generated text that the stylesheet wrote on the
 *   first element with the name, or null.
 */
function generatedTextOn(xml, tag) {
  const match = new RegExp(`<${tag}\\b[^>]*__generatedText="([^"]*)"`).exec(xml);
  return match ? JSON.parse(match[1].replaceAll('&#34;', '"').replaceAll('&quot;', '"')) : null;
}

const describeWithDitaOt = DITA_OT_HOME && JAVA_HOME ? describe : describe.skip;

describeWithDitaOt('webhelp-lite.html5-text', () => {
  let root;

  beforeAll(() => {
    root = writeTempRepository({
      'build.xml': BUILD,
      'temp/webhelp-lite-normalized/a.dita': glossgroup('a', 'b'),
      'temp/webhelp-lite-normalized/b.dita': glossgroup('b', 'a'),
      'temp/webhelp-lite-normalized/c.dita': TOPIC,
    });
    execFileSync(path.join(JAVA_HOME, 'bin', 'java'), [
      '-cp', path.join(DITA_OT_HOME, 'lib', '*'),
      '-Djavax.xml.transform.TransformerFactory=net.sf.saxon.TransformerFactoryImpl',
      'org.apache.tools.ant.Main',
      '-f', path.join(root, 'build.xml'),
      `-Ddita.dir=${DITA_OT_HOME}`,
      `-Dcore.build=${path.join(PLUGIN_DIR, 'build-core.xml')}`,
      `-Ddita.plugin.com.oxygenxml.webhelp.lite.dir=${PLUGIN_DIR}`,
      `-Ddita.temp.dir=${path.join(root, 'temp')}`,
      '-Ddefault.language=es',
    ], { encoding: 'utf8' });
  }, 60000);

  afterAll(() => removeTempRepository(root));

  it('copies a file that the term of another file loaded before', () => {
    const resolved = (name) => fs.readFileSync(path.join(root, 'temp/webhelp-lite-resolved', `${name}.dita`), 'utf8');
    expect(resolved('a')).toContain('__linkTitle="Definition b"');
    expect(resolved('b')).toContain('__linkTitle="Definition a"');
  });

  it('writes the generated text of the default language and of each language change', () => {
    const resolved = fs.readFileSync(path.join(root, 'temp/webhelp-lite-resolved/c.dita'), 'utf8');
    expect(generatedTextOn(resolved, 'topic')).toMatchObject({ note: { note: 'Nota' }, caption: { fig: 'Figura' } });
    expect(generatedTextOn(resolved, 'note')).toMatchObject({ note: { note: '註' }, colon: '：' });
    expect(generatedTextOn(resolved, 'p')).toBeNull();
  });
});
