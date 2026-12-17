/**
 * Babel config for Jest (`babel-jest` loads Babel 7).
 *
 * @param {import('@babel/core').ConfigAPI} api Babel config API
 * @returns {import('@babel/core').TransformOptions}
 */
module.exports = function configureBabel(api) {
  api.cache.forever();
  return {
    presets: [
      ['@babel/preset-env', { targets: { node: 'current' } }],
      ['@babel/preset-react', { runtime: 'automatic' }],
    ],
  };
};
