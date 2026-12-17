/**
 * The customization module of the element rendering templates.
 * `scripts/lib/templates.mjs` bundles it with the rest of this package into
 * `element-rendering.cjs`.
 *
 * `element-rendering-configuration.cjs` is not a part of the bundle. The Ant
 * target writes it with the file of the `webhelp.lite.element-rendering`
 * parameter (`dita-ot/build.xml`). The file in `src/` is for the type check
 * and the tests only.
 */

import configurationFiles from './element-rendering-configuration.cjs';
import { templateElements } from './template-elements.js';

export const elements = templateElements(configurationFiles);
