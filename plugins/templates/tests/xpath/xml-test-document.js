/**
 * A test-only XML parser for the XPath expression engine tests. It writes the
 * structural node shape that the engine reads (`src/xpath/types.js`): element,
 * text, cdata, and processing instruction nodes. It drops comments, as the
 * topic tree does. It reads no DTD, so an element has only the attributes of
 * the XML text.
 */

import { SaxesParser } from 'saxes';

/**
 * Parse an XML text to the top-level node list of the XPath engine.
 */
export class XmlTestDocumentParser {
  /**
   * @param {string} xml The XML text.
   * @returns {import('../../src/xpath/types.js').XPathNode[]} The top-level nodes.
   */
  parse(xml) {
    const root = { children: [] };
    const stack = [root];
    const parser = new SaxesParser({ xmlns: false });
    const append = (node) => stack[stack.length - 1].children.push(node);
    parser.on('opentag', (tag) => {
      const element = { type: 'element', tag: tag.name, attrs: { ...tag.attributes }, children: [] };
      append(element);
      stack.push(element);
    });
    parser.on('closetag', () => stack.pop());
    parser.on('text', (text) => append({ type: 'text', text }));
    parser.on('cdata', (text) => append({ type: 'cdata', text }));
    parser.on('processinginstruction', (pi) => append({ type: 'pi', target: pi.target, text: pi.body }));
    parser.on('error', (error) => {
      throw error;
    });
    parser.write(xml).close();
    return root.children;
  }
}
