# @oxygenxml/webhelp-lite-templates

The templates customization of WebHelp Lite. The plugin
`com.oxygenxml.webhelp.lite` holds it in `templates/`. It renders a DITA element from an element rendering template: JSON that
binds the element to a tree of rendering primitives. A bounded XPath 1.0
engine evaluates the attribute bindings. A template runs no code of its
author.

```js
import { elementRegistry } from '@oxygenxml/webhelp-lite-elements';
import { templateElements } from '@oxygenxml/webhelp-lite-templates';

const registry = elementRegistry.withSelector(templateElements([configurationFile]));
<TopicFrame nodes={topicTree} elementRegistry={registry} />;
```

In DITA-OT, the publication gives the configuration file with the
`webhelp.lite.element-rendering` parameter. With no parameter, the pages load
nothing of the templates.

The configuration loads the built-in configuration files first, for example
the DITA learning and training vocabulary. The procedure to write a
configuration file is in `skills/webhelp-lite-element-rendering/SKILL.md` of
the repository.

React 18 and later. License: Apache-2.0.
