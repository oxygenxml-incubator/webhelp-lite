import { readEffectiveAttribute, readEffectiveAttributes } from './effective-attributes';

/** Attribute node used by XPath without changing the DITA XML node model. */
export class XPathAttribute {
  /**
   * @param {import('./types').XPathNode} owner The element that carries the attribute.
   * @param {string} name The attribute name, with its prefix.
   * @param {string} value The attribute value.
   */
  constructor(owner, name, value) {
    this.owner = owner;
    this.name = name;
    this.value = value;
    this.type = 'attribute';
    Object.freeze(this);
  }
}

/** Document node used as the parent of the parser's top-level node list. */
export class XPathDocument {
  /** @param {import('./types').XPathNode[]} children */
  constructor(children) { this.type = 'document'; this.children = Object.freeze([...children]); Object.freeze(this); }
}

/** Indexed adapter for the DITA `XmlNode` model. */
export class XPathNavigator {
  /**
   * @param {import('./types').XPathNode|import('./types').XPathNode[]} input The document node, or the top-level node list to wrap in one.
   * @param {import('./types').EvaluationBudget} budget The evaluation budget.
   */
  constructor(input, budget) {
    this.document = input instanceof XPathDocument
      ? input
      : new XPathDocument(Array.isArray(input) ? input : [input]);
    this.parents = new WeakMap();
    this.order = new WeakMap();
    this.attributeCache = new WeakMap();
    this.namespaceCache = new WeakMap();
    this.budget = budget;
    this.indexBuilt = false;
  }

  /**
   * @param {import('./types').XPathNode} node The node to look up.
   * @returns {import('./types').XPathNode|null} The parent node, or null for the document node.
   */
  parent(node) { if (node instanceof XPathAttribute) return node.owner; this.ensureIndex(); return this.parents.get(node) ?? null; }

  /**
   * @param {import('./types').XPathNode} node The node to read.
   * @returns {readonly import('./types').XPathNode[]} The child nodes. It is empty for every node that is not an element or the document.
   */
  children(node) {
    if (node instanceof XPathDocument) return node.children;
    if (node?.type === 'element') return node.children ?? [];
    return [];
  }

  /**
   * @param {import('./types').XPathNode} node The element to read.
   * @returns {readonly XPathAttribute[]} The attributes, without the namespace declarations. The result is cached
   * per element.
   */
  attributes(node) {
    if (node?.type !== 'element') return [];
    const cached = this.attributeCache.get(node);
    if (cached) return cached;
    const attrs = readEffectiveAttributes(node);
    // XPath 1.0 section 5.3: "the attribute axis does not contain namespace declarations".
    // https://www.w3.org/TR/1999/REC-xpath-19991116/#attribute-nodes
    const names = Object.keys(attrs).filter((name) => !isNamespaceDeclaration(name));
    this.budget.charge(names.length);
    this.budget.result(names.length);
    const result = Object.freeze(names.map((name) => new XPathAttribute(node, name, this.budget.string(String(attrs[name])))));
    this.attributeCache.set(node, result);
    return result;
  }

  /**
   * @param {import('./types').XPathNode} node The element to read.
   * @param {string} name The attribute name.
   * @returns {XPathAttribute|null} The attribute, or null when it is absent or is a namespace declaration.
   */
  attribute(node, name) {
    if (isNamespaceDeclaration(name)) return null;
    const value = readEffectiveAttribute(node, name);
    if (value === undefined) return null;
    this.budget.charge();
    return new XPathAttribute(node, name, this.budget.string(String(value)));
  }

  /**
   * @param {import('./types').XPathNode} node The element to read.
   * @param {string} queryName The QName from the expression. Its local part can be `*`.
   * @param {import('./types').XPathNode} expressionContext The node that supplies the prefix bindings of the expression.
   * @returns {XPathAttribute[]} The attributes whose expanded name matches.
   */
  attributesByExpandedName(node, queryName, expressionContext) {
    const separator = queryName.indexOf(':');
    if (separator < 0) { const attribute = this.attribute(node, queryName); return attribute ? [attribute] : []; }
    const localName = queryName.slice(separator + 1);
    const queryUri = this.namespaces(expressionContext)[queryName.slice(0, separator)];
    if (queryUri === undefined) return [];
    const attrs = readEffectiveAttributes(node);
    const result = [];
    for (const name of Object.keys(attrs)) {
      this.budget.charge();
      if (isNamespaceDeclaration(name)) continue;
      const nameSeparator = name.indexOf(':');
      if (nameSeparator < 0 || (localName !== '*' && name.slice(nameSeparator + 1) !== localName)) continue;
      const prefixUri = this.namespaces(node)[name.slice(0, nameSeparator)];
      if (prefixUri === queryUri) result.push(new XPathAttribute(node, name, this.budget.string(String(attrs[name]))));
    }
    return result;
  }

  /**
   * @param {import('./types').XPathNode} node The node to read the in-scope prefix bindings of.
   * @returns {Readonly<Record<string, string>>} The prefix to URI map. The default namespace uses the
   * empty prefix.
   */
  namespaces(node) {
    let current = node instanceof XPathAttribute ? node.owner : node;
    const cached = this.namespaceCache.get(current);
    if (cached) return cached;
    const chain = [];
    while (current?.type === 'element') { chain.push(current); current = this.parent(current); }
    // Keyed by an authored namespace prefix, so the table carries no prototype:
    // `xmlns:__proto__` is a legal declaration.
    const bindings = Object.assign(Object.create(null), { xml: 'http://www.w3.org/XML/1998/namespace' });
    for (const element of chain.reverse()) {
      for (const [name, value] of Object.entries(readEffectiveAttributes(element))) {
        if (name === 'xmlns') bindings[''] = String(value);
        else if (name.startsWith('xmlns:')) bindings[name.slice(6)] = String(value);
      }
    }
    const result = Object.freeze(bindings);
    if (node?.type === 'element') this.namespaceCache.set(node, result);
    return result;
  }

  /**
   * @param {import('./types').XPathNode} node The element or attribute to read.
   * @returns {string} The namespace URI, or an empty string when the node is in no namespace.
   */
  namespaceUri(node) {
    const name = node instanceof XPathAttribute ? node.name : node?.tag;
    if (!name) return '';
    const separator = name.indexOf(':');
    if (separator < 0) return node instanceof XPathAttribute ? '' : (this.namespaces(node)[''] ?? '');
    return this.namespaces(node)[name.slice(0, separator)] ?? '';
  }

  /**
   * @param {import('./types').XPathNode} node The node to read.
   * @returns {string} The XPath string-value: the joined text of the node and of its descendants.
   */
  // eslint-disable-next-line complexity -- docs/plans/t-copied-complexity.md
  stringValue(node) {
    if (node instanceof XPathAttribute) return node.value;
    if (node?.type === 'text' || node?.type === 'cdata' || node?.type === 'comment' || node?.type === 'pi') return this.budget.string(node.text ?? '');
    const chunks = [];
    let length = 0;
    const stack = [...this.children(node)].reverse();
    while (stack.length > 0) {
      const current = stack.pop();
      this.budget.charge();
      if (current.type === 'text' || current.type === 'cdata') {
        const text = current.text ?? '';
        length += text.length;
        this.budget.stringLength(length);
        this.budget.charge(text.length);
        chunks.push(text);
      }
      else {
        const children = this.children(current);
        for (let index = children.length - 1; index >= 0; index -= 1) stack.push(children[index]);
      }
    }
    return chunks.join('');
  }

  /**
   * @param {import('./types').XPathNode} node The node to look up.
   * @returns {number} The document-order index. An attribute sorts just after its owner element.
   */
  orderOf(node) {
    this.ensureIndex();
    if (node instanceof XPathAttribute) return (this.order.get(node.owner) ?? 0) + 0.5;
    return this.order.get(node) ?? Number.MAX_SAFE_INTEGER;
  }

  /** @returns {void} */
  buildIndex() {
    let order = 0;
    /** @type {Array<{node: import('./types').XPathNode, parent: import('./types').XPathNode|null}>} */
    const stack = [{ node: this.document, parent: null }];
    while (stack.length > 0) {
      const { node, parent } = stack.pop();
      this.budget.charge();
      if (parent) this.parents.set(node, parent);
      this.order.set(node, order); order += 1;
      const children = this.children(node);
      for (let index = children.length - 1; index >= 0; index -= 1) stack.push({ node: children[index], parent: node });
    }
    this.indexBuilt = true;
  }

  /** Build parent and document-order indexes only when an expression needs them. @returns {void} */
  ensureIndex() { if (!this.indexBuilt) this.buildIndex(); }
}

/** Ordered, duplicate-free XPath node collection. */
export class XPathNodeSet {
  /**
   * @param {import('./types').XPathNode[]} nodes The nodes to hold. Duplicates are dropped.
   * @param {XPathNavigator} navigator The navigator that supplies the document order.
   * @param {boolean} [preserveOrder] True to keep the input order and skip the sort.
   */
  constructor(nodes, navigator, preserveOrder = false) {
    const distinct = unique(nodes);
    navigator.budget.charge(distinct.length);
    this.nodes = Object.freeze(preserveOrder || distinct.length < 2 ? distinct : distinct.sort((left, right) => {
      navigator.budget.charge();
      return navigator.orderOf(left) - navigator.orderOf(right);
    }));
    this.navigator = navigator;
    Object.freeze(this);
  }

  /** @returns {number} */
  get length() { return this.nodes.length; }
  /** @returns {IterableIterator<import('./types').XPathNode>} */
  [Symbol.iterator]() { return this.nodes[Symbol.iterator](); }
}

/**
 * @param {import('./types').XPathNode[]} nodes The nodes to filter.
 * @returns {import('./types').XPathNode[]} The nodes without duplicates, in input order.
 */
function unique(nodes) {
  const seen = new Set();
  return nodes.filter((node) => { if (seen.has(node)) return false; seen.add(node); return true; });
}

/**
 * @param {string} name The attribute name.
 * @returns {boolean} True for `xmlns` and for every `xmlns:` prefix declaration.
 */
function isNamespaceDeclaration(name) { return name === 'xmlns' || name.startsWith('xmlns:'); }
