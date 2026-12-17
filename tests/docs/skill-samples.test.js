/**
 * The code samples of the skills in `skills/` work.
 *
 * - Each JavaScript sample compiles with the compiler that the build uses for
 *   a customization module (Sucrase).
 * - Each import of a sample names a module that a customization module can
 *   import, and each named import is an export of that module. A relative
 *   import names a library of the plugin, and the test does not check it.
 * - Each sample that exports `TopicTemplate` or `LandingTemplate` is a complete
 *   module: `renderSiteFiles` renders a topic page and the landing page with it.
 * - Each JSON sample parses. A sample that holds templates compiles in an
 *   element rendering configuration.
 * - Each XML sample is well-formed.
 */

import fs from 'node:fs';
import path from 'node:path';

import * as React from 'react';
import { SaxesParser } from 'saxes';

import { loadElementRenderingConfiguration } from '../../plugins/templates/src/index.js';
import { ContributionCompiler } from '../../plugins/webhelp/src/server/contributions.js';
import { CONTRIBUTION_IMPORTS } from '../../plugins/webhelp/src/page/tree.jsx';
import { renderSiteFiles } from '../../plugins/webhelp/src/server/render-site.js';

const REPO_ROOT = path.join(__dirname, '..', '..');
const SKILLS_DIR = path.join(REPO_ROOT, 'skills');
const INPUT_DIR = path.join(REPO_ROOT, 'plugins', 'webhelp', 'tests', 'inputs', 'flowers-webhelp-lite');

/** The topic that a complete module renders. */
const SAMPLE_TOPIC = 'topics/flowers/gardenia.dita';

/** A fenced code block of a Markdown page. */
const FENCE = /^```(\w+)\n([\s\S]*?)^```$/gm;

/** One `import … from '…'` statement. */
const IMPORT = /^import\s+([\s\S]*?)\s+from\s+'([^']+)';$/gm;

/**
 * One code sample.
 *
 * @typedef {object} Sample
 * @property {string} id The page and the position of the sample.
 * @property {string} language The language of the fence.
 * @property {string} text The code.
 */

/**
 * The code samples of the pages, by language.
 *
 * @param {string[]} languages The fence languages to read.
 * @returns {Array<[string, Sample]>} The samples, with their ids.
 */
function samples(languages) {
  const found = [];
  const pages = fs.readdirSync(SKILLS_DIR, { recursive: true }).filter((file) => file.endsWith('.md')).sort();
  for (const page of pages) {
    const text = fs.readFileSync(path.join(SKILLS_DIR, page), 'utf8');
    for (const match of text.matchAll(FENCE)) {
      if (!languages.includes(match[1])) continue;
      const line = text.slice(0, match.index).split('\n').length;
      const id = `${page}:${line}`;
      found.push([id, { id, language: match[1], text: match[2] }]);
    }
  }
  return found;
}

/**
 * The names that one import statement takes.
 *
 * @param {string} clause The import clause, for example `{ a, b as c }`.
 * @returns {string[]} The imported export names; empty for a namespace or a default import.
 */
function namedImports(clause) {
  const named = /\{([\s\S]*)\}/.exec(clause);
  if (!named) return [];
  return named[1].split(',').map((part) => part.trim().split(/\s+as\s+/)[0]).filter(Boolean);
}

/**
 * Whether a sample is a complete customization module.
 *
 * @param {string} text The code.
 * @returns {boolean} True when it exports a page template.
 */
function isModule(text) {
  return /^export function (?:TopicTemplate|LandingTemplate)\b/m.test(text);
}

const SCRIPT_SAMPLES = samples(['jsx', 'js']);
const MODULE_SAMPLES = SCRIPT_SAMPLES.filter(([, sample]) => isModule(sample.text));

describe('the JavaScript samples of the skills', () => {
  it('exist', () => {
    expect(SCRIPT_SAMPLES.length).toBeGreaterThan(20);
    expect(MODULE_SAMPLES.length).toBeGreaterThan(5);
  });

  it.each(SCRIPT_SAMPLES)('%s compiles', (_id, sample) => {
    expect(() => ContributionCompiler.compile(sample.text, sample.id)).not.toThrow();
  });

  it.each(SCRIPT_SAMPLES)('%s imports only names that exist', (_id, sample) => {
    const missing = [];
    for (const [, clause, source] of sample.text.matchAll(IMPORT)) {
      // A relative import names a library of the plugin, which the sample does not hold.
      if (source.startsWith('./') || source.startsWith('../')) continue;
      const module = source === 'react' ? React : CONTRIBUTION_IMPORTS[source];
      if (!module) {
        missing.push(source);
        continue;
      }
      missing.push(...namedImports(clause).filter((name) => !(name in module)).map((name) => `${source}#${name}`));
    }
    expect(missing).toEqual([]);
  });
});

describe('the complete modules of the skills', () => {
  const publicationData = fs.readFileSync(path.join(INPUT_DIR, 'webhelp-lite-publication.json'), 'utf8');
  const topicText = fs.readFileSync(path.join(INPUT_DIR, 'resolved', SAMPLE_TOPIC), 'utf8');

  it.each(MODULE_SAMPLES)('%s renders a topic page and the landing page', (_id, sample) => {
    const { files } = renderSiteFiles({
      publicationData,
      rootMapPath: 'flowers.ditamap',
      topics: { [SAMPLE_TOPIC]: topicText },
      contributions: { customizations: [{ id: `docs/${sample.id}`, text: sample.text }] },
    });
    const pages = new Map(files.map((file) => [file.path, file.text]));

    expect(pages.get('index.html')).toContain('<div id="webhelp-lite-root">');
    expect(pages.get('topics/flowers/gardenia.html')).toContain('data-scope="topic" data-part="content"');
  });
});

describe('the JSON samples of the skills', () => {
  it.each(samples(['json']))('%s parses, and its templates compile', (_id, sample) => {
    const value = parseJsonSample(sample.text);
    const entries = (Array.isArray(value) ? value : [value]).flatMap((entry) => entry.templates ?? [entry]);
    const templates = entries.filter((entry) => entry.match && entry.template);
    if (templates.length) {
      expect(() => loadElementRenderingConfiguration([{ templates }])).not.toThrow();
    }
  });
});

describe('the XML samples of the skills', () => {
  it.each(samples(['xml']))('%s is well-formed', (_id, sample) => {
    expect(() => new SaxesParser().write(sample.text).close()).not.toThrow();
  });
});

/**
 * A JSON sample: a descriptor, one entry of its `templates` array, or a part
 * of an entry.
 *
 * @typedef {{templates?: JsonSample[], match?: string, template?: import('@oxygenxml/webhelp-lite-templates').DescriptorNode}} JsonSample
 */

/**
 * Parse a JSON sample. A sample can be one value, or a list of values with no
 * enclosing brackets, as a descriptor shows a part of its `templates` array.
 *
 * @param {string} text The sample.
 * @returns {JsonSample|JsonSample[]} The value.
 */
function parseJsonSample(text) {
  try {
    return JSON.parse(text);
  } catch {
    return JSON.parse(`[${text}]`);
  }
}
