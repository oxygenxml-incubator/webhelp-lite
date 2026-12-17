/**
 * One-use source-location state for a template context node.
 */

/** @typedef {import('./types.js').TopicNode} TopicNode */
/** @typedef {{ toDataLoc: () => string }} SourceLocation */

/**
 * Create the mutable `data-loc` claim state for one source node.
 *
 * A node of the topic tree carries no source location, so the state starts
 * unclaimed with no `data-loc` to render. A host node can carry a `location`.
 *
 * @param {TopicNode|null|undefined} source Source node.
 * @returns {import('./types.js').SourceLocationClaim} Mutable render-walk state.
 */
export function sourceLocationState(source) {
  // A host node is outside the topic tree types, so its `location` is read as the host wrote it.
  const location = source && 'location' in source ? /** @type {SourceLocation} */ (source.location) : undefined;
  return { dataLoc: location?.toDataLoc(), claimed: false };
}
