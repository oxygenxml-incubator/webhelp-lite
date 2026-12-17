/** Base class for safe XPath failures. */
export class XPathError extends Error {
  /**
   * @param {string} message The failure text.
   * @param {number|null} [offset] The character offset in the XPath source.
   */
  constructor(message, offset = null) {
    super(offset === null ? message : `${message} at offset ${offset}`);
    this.name = new.target.name;
    this.offset = offset;
  }
}

/** Reports invalid or unsupported XPath source. */
export class XPathSyntaxError extends XPathError {}

/** Reports an execution resource limit. */
export class XPathLimitError extends XPathError {}
