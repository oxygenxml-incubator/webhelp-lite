/** Immutable resource limits for one XPath compiler or evaluation. */
export class XPathLimits {
  /** @param {Partial<XPathLimits>} [values] */
  constructor(values = {}) {
    this.maxExpressionLength = positive(values.maxExpressionLength, 4096);
    this.maxTokens = positive(values.maxTokens, 1024);
    this.maxParseDepth = positive(values.maxParseDepth, 64);
    this.maxAstNodes = positive(values.maxAstNodes, 2048);
    this.maxEvaluationSteps = positive(values.maxEvaluationSteps, 100000);
    this.maxResultNodes = positive(values.maxResultNodes, 10000);
    this.maxStringLength = positive(values.maxStringLength, 1000000);
    Object.freeze(this);
  }
}

/**
 * @param {number|undefined} value The configured limit.
 * @param {number} fallback The limit to use when `value` is undefined.
 * @returns {number} The limit to apply. It throws when `value` is not a positive safe integer.
 */
function positive(value, fallback) {
  if (value === undefined) return fallback;
  if (!Number.isSafeInteger(value) || value <= 0) throw new TypeError('XPath limits must be positive integers');
  return value;
}
