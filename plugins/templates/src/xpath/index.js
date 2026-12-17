/**
 * The XPath expression engine: the bounded XPath 1.0 subset of extension
 * templates. It reads the structural node shape of `types.js`.
 */

export { CompiledXPath, XPathCompiler } from './compiler';
export { XPathError, XPathLimitError, XPathSyntaxError } from './errors';
export { XPathLimits } from './limits';
export { XPathAttribute, XPathDocument, XPathNodeSet } from './navigator';
