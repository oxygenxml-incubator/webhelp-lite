# ADR 0008: Element rendering templates are an optional customization on the element selector API

## Status

Accepted. It changes one rejected alternative of
[ADR 0006](0006-element-selectors.md): element rendering templates as an
optional part of WebHelp Lite.

## Context

An element component is code. An AI agent or an author can write JSON with
less risk than code: the JSON names safe rendering primitives only, and
WebHelp Lite holds the code of the primitives. Vercel `json-render` uses the
same model.

ADR 0006 removed the element rendering templates, the XPath expression engine,
and the transport of the configuration files in WebHelp Lite. ADR 0007 added
libraries to the contributions. The element selector API can now carry the
templates with no change to component selection.

## Decision

- **The templates are a customization module.** The package `plugins/templates` builds one customization module, `element-rendering.cjs`. Its `elements` export is an element selector. The selector gives the declarative element component to each element whose `@class` token or element name a template matches.
- **The plugin `com.oxygenxml.webhelp.lite` holds the templates in `templates/`.** One `dita install` installs WebHelp Lite and the templates. DITA-OT installs one plugin from one zip, so a second plugin needs a second install.
- **The templates are off by default.** `dita install` adds no catalog entry of the templates. The pages of a publication with no configuration file load no code of the templates.
- **The publication gives one configuration file with a parameter.** WebHelp Lite declares `webhelp.lite.element-rendering`. A DITA-OT project file gives it with `<param name="webhelp.lite.element-rendering" path="element-rendering.json"/>`.
- **An Ant target turns on the templates.** `webhelp-lite.templates.configure` runs after the preprocessing. It parses the file as JSON, and writes it as the library `templates/element-rendering-configuration.cjs`. A file that is not JSON stops the build, so the library runs no code of the author. The target also writes a contribution catalog into the temporary directory: the installed catalog, then the customization module, the style sheet, and the library of the templates. The render reads the catalog of the `webhelp.lite.contributions` property.
- **A template names rendering primitives only.** `Default` renders the next candidate of component selection.
- **The topic renderer gets one generic change.** `useDitaElement` gives `topicNodes`, the nodes that the walk started from, so the XPath expression engine reads the ancestors of an element.
- **The templates keep the render budget.** One budget covers each topic tree.

## Consequences

- A site with no configuration file has no template runtime and no XPath expression engine.
- A configuration file runs no code of its author.
- No package imports `templates`. The topic renderer has no template code.
- The templates come after the customizations of the other plugins in the catalog. The element component of a plugin thus wraps the declarative element component.
- A plugin cannot give a configuration file. Only the publication gives one.
- The element selector does not get the element name. A configuration that matches element names thus also gets the declarative element component for each element with no `@class`. The component renders the next candidate when no template matches.
- A class name of a configuration file has a style only when a style sheet of the site holds it.

## Alternatives rejected

- **A separate plugin `com.oxygenxml.webhelp.lite.templates`.** The user installs two zips in the correct order, and the release publishes two plugins.
- **A catalog entry of the templates in the installed catalog.** Each page then loads the template runtime, also with no configuration file.
- **Libraries that other plugins import.** Each plugin that gives a configuration then needs a customization module, so the author writes code.
- **A build script that bundles the runtime with a configuration file.** Each plugin then carries a copy of the runtime, and the author needs Node.js.
