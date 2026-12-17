# @oxygenxml/webhelp-lite

The WebHelp output of webhelp-lite. It holds the customization API (hooks, parts,
and the default skin), the static page tree, `renderSite`, and the page script.

Most users do not install this package. They install the DITA-OT plugin
`com.oxygenxml.webhelp.lite`, which holds a build of it, and publish with
`dita -f webhelp-lite`. See the README of the repository.

A customization module imports `@oxygenxml/webhelp-lite/skin`:

```jsx
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate afterTopic={<p>Was this page helpful?</p>} />;
}
```

An application that renders the pages itself imports the hooks and the parts
from `@oxygenxml/webhelp-lite`.

## The DITA-OT plugin

The plugin zip holds this package as two bundles, the core XSLT, and the Ant
task `RenderSiteTask`, which renders the site in GraalJS, in the DITA-OT JVM.

- It needs Java 17 or later, and no Node.js.
- It holds the GraalJS polyglot jars of version 25.0.5: 62 MB in 12 jars.
  Their licenses are the Universal Permissive License 1.0, the MIT license, and
  the Unicode/ICU license (NOTICE).

React 18 and later. License: Apache-2.0.
