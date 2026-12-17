import { XmlTestDocumentParser } from './xml-test-document.js';
import fs from 'node:fs';
import path from 'node:path';
import { XPathAttribute, XPathCompiler, XPathNodeSet } from '../../src/xpath/index.js';

const fixtureDirectory = path.join(__dirname, 'fixtures');
const fixtureFiles = fs.readdirSync(fixtureDirectory).filter((name) => name.endsWith('.json')).sort();
const compiler = new XPathCompiler();
const documentParser = new XmlTestDocumentParser();

/** Return the root element from a parsed document. @param {import('../src/types').XPathNode[]} nodes @returns {import('../src/types').XPathNode|undefined} */
function rootElement(nodes) { return nodes.find((node) => node.type === 'element'); }
/** Normalize an XPath result for fixture comparison. @param {import('../src/types').XPathValue} value @returns {string|number|boolean|string[]} */
function normalize(value) {
  if (!(value instanceof XPathNodeSet)) return value;
  return value.nodes.map((node) => node instanceof XPathAttribute ? node.value : value.navigator.stringValue(node));
}

for (const file of fixtureFiles) {
  const fixtures = JSON.parse(fs.readFileSync(path.join(fixtureDirectory, file), 'utf8'));
  describe(file, () => {
    test.each(fixtures)('$name', (fixture) => {
      const documentNodes = documentParser.parse(fixture.xml);
      const root = rootElement(documentNodes);
      const expression = compiler.compile(fixture.xpath);
      expect(normalize(expression.evaluate(root, documentNodes))).toEqual(fixture.result);
      if (fixture.fast) expect(expression.fastEvaluator).not.toBeNull();
    });
  });
}
