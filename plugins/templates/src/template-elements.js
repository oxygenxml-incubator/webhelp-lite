/**
 * The element selector of element rendering configuration files.
 */

import { templateElementSelector } from './components/DeclarativeElement.jsx';
import { compileElementRenderingConfiguration } from './lib/template-loader.js';

/**
 * The element selector of the built-in configuration files and the given
 * files. A customization module exports it as `elements`.
 *
 * @param {readonly import('./lib/types.js').DescriptorFile[]} configurationFiles
 *   The parsed element rendering configuration files, in order. A later file
 *   wins an equal-priority match.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').ElementSelector} The element selector.
 * @throws {TypeError} When a configuration file is invalid.
 */
export function templateElements(configurationFiles) {
  return templateElementSelector(compileElementRenderingConfiguration(configurationFiles));
}
