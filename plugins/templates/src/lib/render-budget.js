/**
 * The page render budget: the limits of the work that the declarative element
 * component does for one page. The component runs one XPath evaluation for
 * each bound attribute of each node, and the XPath expression engine limits
 * one evaluation only, so one budget covers the page.
 */

import { createContext } from 'react';

/** The default page limits. */
const DEFAULT_RENDER_LIMITS = Object.freeze({ maxEvaluations: 10000, maxNodes: 50000 });

/**
 * The evaluation and node limits of the templates of one topic tree. `reset`
 * returns it to its limits.
 */
export class RenderBudget {
  /**
   * @param {{maxEvaluations?: number, maxNodes?: number}} [limits] Changes to the default limits.
   */
  constructor(limits = {}) {
    this.limits = Object.freeze({ ...DEFAULT_RENDER_LIMITS, ...limits });
    this.reset();
  }

  /** @returns {void} */
  reset() {
    this.remainingEvaluations = this.limits.maxEvaluations;
    this.remainingNodes = this.limits.maxNodes;
    this.exhausted = false;
    this.diagnosticEmitted = false;
  }

  /**
   * Charge one XPath evaluation.
   *
   * @returns {void}
   * @throws {RenderLimitError} When the evaluation budget is spent.
   */
  evaluation() {
    if (this.remainingEvaluations <= 0) this.#stop('XPath evaluation budget exceeded');
    this.remainingEvaluations -= 1;
  }

  /**
   * Charge one emitted React node.
   *
   * @returns {void}
   * @throws {RenderLimitError} When the node budget is spent.
   */
  node() {
    if (this.remainingNodes <= 0) this.#stop('Emitted node budget exceeded');
    this.remainingNodes -= 1;
  }

  /**
   * Take the right to render the one diagnostic placeholder of the page. After
   * the budget is spent, every node fails, and only the first one shows it.
   *
   * @returns {boolean} True for the first caller only.
   */
  claimDiagnostic() {
    if (this.diagnosticEmitted) return false;
    this.diagnosticEmitted = true;
    return true;
  }

  /**
   * @param {string} message Diagnostic message.
   * @returns {never}
   */
  #stop(message) {
    this.exhausted = true;
    throw new RenderLimitError(message);
  }
}

/** The recoverable failure of a spent page render budget. */
export class RenderLimitError extends Error {
  /** @param {string} message Diagnostic message. */
  constructor(message) {
    super(message);
    this.name = 'RenderLimitError';
  }
}

/**
 * The page render budget that a host gives, or null. With no budget, the
 * declarative element component uses one budget for each topic tree.
 *
 * @type {import('react').Context<RenderBudget|null>}
 */
export const RenderBudgetContext = createContext(/** @type {RenderBudget|null} */ (null));
