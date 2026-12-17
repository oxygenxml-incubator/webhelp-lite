# ADR 0002: Other DITA-OT plugins contribute page templates, element components, and style sheets

## Status

Accepted. [ADR 0006](0006-element-selectors.md) replaces the element part.
[ADR 0007](0007-element-component-api-for-interactive-content.md) adds the
libraries to the import list.

## Context

A customization module changes the pages of WebHelp:

- **Template replacement.** A customization module exports a page template,
  such as `TopicTemplate` or `LandingTemplate`, and the template replaces the
  default template (`skills/webhelp-lite-chrome/references/api.md` section 1).
- **Element components.** A customization module exports an element selector,
  which gives element components for some elements
  ([ADR 0006](0006-element-selectors.md)).

The static site of `com.oxygenxml.webhelp.lite`
([ADR 0001](0001-static-site-from-resolved-dita.md)) must offer these
mechanisms, and no other one. A DITA-OT user extends a transtype in one
way: the user installs another plugin, and that plugin extends the transtype
through an extension point. A user does not build the plugin of the transtype
again.

Four questions decide the design:

1. How does DITA-OT tell the render which files other plugins contribute?
2. In what form does a plugin ship a page template?
3. How do the server render and the hydration use the same template?
4. What happens when two plugins replace the same template?

## Decision

- **Extension point.** The plugin defines
  `com.oxygenxml.webhelp.lite.contribution`. A feature names an OASIS catalog
  file with `webhelp-lite:customization` and `webhelp-lite:style` entries.
  `dita install` inserts the entries into
  `contributions.xml` with `InsertCatalogActionRelative`, which writes an
  `xml:base` for each entry.
- **Template replacement.** A `webhelp-lite:customization` file is a
  customization module: JavaScript with JSX and `import` statements. It exports
  `TopicTemplate`, `LandingTemplate`, or both, and `elements` for the element
  registry. It imports only `react`, `react/jsx-runtime`,
  `@oxygenxml/webhelp-lite-core`, and `@oxygenxml/webhelp-lite/skin`.
- **Compilation at publish time.** The render compiles each customization
  module with Sucrase to a CommonJS factory. It runs the factories for the
  render at build time, and writes them into `webhelp-lite/contributions.js`.
  The page script runs the same factories with its own React and skin.
  `RenderSiteTask` reads the catalog and the files, and gives their text to the
  render ([ADR 0005](0005-graaljs.md)).
- **One plugin for each template.** When two plugins export the same template,
  the build fails and names the two modules.
- **No build-time customization.** The plugin build bundles no customization
  module, and the transtype has no parameter that selects one.

## Consequences

- A plugin replaces a template with no build step and no copy of React. Its
  module runs with the React of the page script, so hooks and context work.
- A plugin that adds one component to the topic page replaces the whole
  `TopicTemplate`. It renders `StaticDefault.TopicTemplate` with its own area
  props. So two plugins cannot both change the topic page.
- The import list and the template names are the public contract. A new
  importable name or a new template name is a change to this ADR.
- The render bundle carries Sucrase. The page script does not
  (`tests/architecture/page-script-closure.test.js`).
- In the build, a module runs in the GraalJS context of the render, with no
  file access and no host access.
- A contributed template cannot use the Tailwind classes that are not in the
  site style sheet. A plugin contributes its own style sheet.
- The other DITA-OT integration actions do not fit. `ImportAntLibAction`
  writes `${dita.dir}/../<plugin>/...`, which is not the plugin directory, and
  `InsertAction` writes no location.

## Alternatives rejected

- **Area contributions.** A plugin adds a component to a named area, and
  several plugins add to the same page. This is a third mechanism that WebHelp
  does not have, so a component would need two forms.
- **A customization bundled at plugin build time.** The user needs this
  repository and its build tools, and must build the plugin again for each
  change.
- **Pre-bundled modules.** Each plugin ships a bundle with its own React. Two
  React copies break hooks and context, and the plugin author needs a bundler.
- **Import maps and ES modules in the browser.** The render at build time
  resolves no import map, so the two renders would load the module in two
  different ways.
- **A bundler at publish time.** esbuild has native binaries for each
  platform, and a DITA-OT install must not depend on one.
