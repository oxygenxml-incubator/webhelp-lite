# Package a customization as a DITA-OT plugin

**Do this when:** you have a customization module or a style sheet, and you
want every `webhelp-lite` publication of a DITA-OT install to use it.

A DITA-OT user extends a transtype in one way: the user installs another
plugin, and that plugin extends the transtype through an extension point. You
do not build WebHelp Lite again.

## 1. The extension point

WebHelp Lite (`com.oxygenxml.webhelp.lite`) defines the extension point
`com.oxygenxml.webhelp.lite.contribution`. A plugin that contributes names an
OASIS catalog file in a feature of that extension point. The catalog has one
entry for each file:

| Entry name | File | Effect |
| --- | --- | --- |
| `webhelp-lite:customization` | A customization module (`.jsx`) | It replaces `TopicTemplate`, `LandingTemplate`, or both, and adds its element selector, `elements`, to the element registry ([`api.md`](../../webhelp-lite-chrome/references/api.md#1-the-customization-module)). |
| `webhelp-lite:style` | A style sheet (`.css`) | Every page links it after the WebHelp style sheet ([`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md)). |
| `webhelp-lite:library` | A library (`.js`) | A customization module of the same plugin imports it with a relative path, for example `import Prism from './vendor/prism.js'` ([`webhelp-lite-element-component`](../../webhelp-lite-element-component/SKILL.md#step-8-use-a-library)). |

Another entry name stops the build with an error.

## 2. The files of the plugin

```text
com.example.feedback/
├── plugin.xml
└── webhelp-lite/
    ├── contribution.xml      the catalog
    ├── feedback.jsx          webhelp-lite:customization
    └── feedback.css          webhelp-lite:style
```

`plugin.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<plugin id="com.example.feedback">
  <require plugin="com.oxygenxml.webhelp.lite"/>
  <feature extension="com.oxygenxml.webhelp.lite.contribution" file="webhelp-lite/contribution.xml"/>
</plugin>
```

`webhelp-lite/contribution.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">
  <uri name="webhelp-lite:customization" uri="feedback.jsx"/>
  <uri name="webhelp-lite:style" uri="feedback.css"/>
</catalog>
```

`webhelp-lite/feedback.jsx`:

```jsx
import { useState } from 'react';
import { StaticDefault, useTopic } from '@oxygenxml/webhelp-lite/skin';

function Feedback() {
  const topic = useTopic();
  const [answer, setAnswer] = useState(null);
  if (answer) return <p role="status" className="example-feedback">Thank you for your answer about “{topic.title}”.</p>;
  return (
    <aside className="example-feedback" aria-label="Feedback">
      <span>Was “{topic.title}” helpful?</span>
      <button type="button" onClick={() => setAnswer('yes')}>Yes</button>
      <button type="button" onClick={() => setAnswer('no')}>No</button>
    </aside>
  );
}

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate afterTopic={<Feedback />} />;
}
```

`webhelp-lite/feedback.css`:

```css
.example-feedback {
  display: flex;
  gap: 0.5rem;
  margin-top: 2rem;
  color: var(--wh-text-secondary);
}
```

`plugins/webhelp/examples/dita-ot-plugins/` holds two complete example
plugins: an announcement on the landing page, and a copy button on code blocks
with a feedback question.

## 3. Install the plugin

`dita install` takes a zip file, with the plugin directory as the root of the
zip. Zip the plugin directory, for example with
`zip -r com.example.feedback.zip com.example.feedback`, or on Windows with
`tar.exe -a -c -f com.example.feedback.zip com.example.feedback`
([`SKILL.md`](../SKILL.md#3-install-and-publish)). Install WebHelp Lite first,
then your plugin:

```sh
dita install com.oxygenxml.webhelp.lite.zip
dita install com.example.feedback.zip
```

`dita install` copies your plugin directory into `plugins/com.example.feedback/`
of DITA-OT. Then it copies the entries of your catalog into `contributions.xml`
of WebHelp Lite, with an `xml:base` on each entry that points to that copy. The
render reads the files of the copy, not the files of your directory. Then
publish as usual:

```sh
dita -i guide.ditamap -f webhelp-lite -o out
```

After a change to a file of your plugin directory, make the zip again and
install it with `--force`. Without `--force`, DITA-OT prints that the plugin
is already installed and keeps the old copy:

```sh
dita install com.example.feedback.zip --force
```

You can also edit the copy in `plugins/com.example.feedback/` of DITA-OT and
publish again. A change of the catalog in that copy needs `dita install` with
no argument.

## 4. What the build does with the files

1. The render step reads `contributions.xml` and the files that it names.
2. It compiles each customization module and each library with Sucrase.
   Sucrase turns the JSX into calls of `react/jsx-runtime`, and each `import`
   into a `require` of one of the allowed modules or of a library.
3. It runs the modules for the render of the pages at build time.
4. It writes the compiled modules and libraries into `webhelp-lite/contributions.js`. Each
   page loads that script before the page script, and the page script runs the
   same modules with its own React and skin. So the hydration uses the templates
   that rendered the page.
5. It copies each style sheet to `webhelp-lite/contributions/<n>-<name>.css`,
   and each page links it after the WebHelp style sheet.
6. It adds the element selector of each customization module to the element
   registry, in catalog order.

The build compiles the modules at publish time, so the plugin needs no build
step and no copy of React. The module uses the React of the page, so hooks and
context work.

## 5. Rules and conflicts

- **One plugin for each template.** When two installed plugins export the same
  template name, the build stops and names the two modules. A plugin that adds
  one component to the topic page replaces the whole `TopicTemplate`, so two
  plugins cannot both change the topic page. Put the two changes in one module.
- **Allowed imports.** A module imports only `react`, `react/jsx-runtime`,
  `@oxygenxml/webhelp-lite-core`, `@oxygenxml/webhelp-lite/skin`, and the libraries of
  its own plugin. Another import stops the build.
- **Libraries.** A module imports a library with a path relative to the
  module. The path must name a file that a `webhelp-lite:library` entry of the
  catalog names, and it cannot leave the plugin directory. A library runs one
  time, on its first import. Each page loads all libraries, so keep them small.
- **Allowed exports.** A module exports only `TopicTemplate`,
  `LandingTemplate`, and `elements`. Another export stops the build.
- **Classes.** The site style sheet holds the Tailwind classes of the product
  only. A class that only your module uses has no rule. Write that rule in your
  style sheet.
- **Trust.** In the build, a module runs in GraalJS with no file access and no
  access to Java. In the page, it runs with the rights of the page. Install only
  plugins that you trust.

## 6. Test the plugin

Publish one map and open a topic page and the landing page in a browser. Check
that the browser console shows no error. A hydration error means that the
render and the page script drew different markup: look for a value that the
template reads from the date, a random number, the window, or browser storage
during the render.
