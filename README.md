# webhelp-lite

The `webhelp-lite` DITA-OT transtype publishes a DITA map in a lightweight Web Help format using React. 

This format is similar with the format used in the [Oxygen Content Fusion Publication Preview page](https://www.oxygenxml.com/doc/versions/10.0/ug-content-fusion-cloud/topics/cf-publication-preview.html). The Publication Preview page offers a live preview of any DITA Publication on any branch of a project without any build time, however it does not currently support all the customization options available in this repository.

## Key benefits

- **Customization API designed for AI agents.** The [customization skills](skills/README.md) are step-by-step procedures that an AI agent can follow, from a colour change to a new page design.
- **Safe element customizations from an AI agent.** An [element rendering template](skills/webhelp-lite-element-rendering/SKILL.md) is a JSON file, not code. It selects DITA elements with XPath and renders them with a fixed set of rendering primitives. The build reads the file as JSON only, so a template cannot run code at publish time or in the browser. You can let an AI agent write a template and review only the JSON. You do not install a plugin: one parameter of the publication gives the file.
- **Use React libraries from npm.** A customization can use a React library
  for code highlight, diagrams, charts, or forms. The
  [recipes](skills/webhelp-lite-element-component/references/recipes.md) use
  Prism, Mermaid, and json-render.
- **Seamless interactive content.** Each element is rendered by a React component, so using interactive content fits perfectly with a clear lifecycle and seamless nesting. 
- **Granular shell customization.** You can replace the one area of the page, or reimplement it reusing its building blocks. 
- **Zero build time in Oxygen Content Fusion.** [Oxygen Content Fusion](https://oxygenxml.com/contentfusion/) uses a similar format to give a *live staging server*m showing a topic immediately, with no publish step.
- **Customizations that you can test.** You test a component with the usual React test tools, for example Jest and React Testing Library.

## Quick start

You need DITA-OT 4.2 or later and Java 17 or later. You do not need Node.js.

1. Install the plugin from the GitHub release:

   ```sh
   dita install https://github.com/oxygenxml-incubator/webhelp-lite/releases/latest/download/com.oxygenxml.webhelp.lite.zip
   ```

2. Publish a map:

   ```sh
   dita -i guide.ditamap -f webhelp-lite -o out
   ```

3. Open `out/index.html` in a browser. Each topic has its page next to the
   files of the map, for example `out/topics/install.html`. The site works
   from disk and from any file server.

## Build the plugin zip from the source

You need Node.js 20 or later, Java 17 or later, and Maven. The build runs on
Linux, macOS, and Windows.

```sh
npm install
npm run build:plugin
```

The build writes `dist/com.oxygenxml.webhelp.lite.zip`. Install it with:

```sh
dita install dist/com.oxygenxml.webhelp.lite.zip
```

`npm run build:plugin -- -DskipTests` builds the zip faster. It does not run
the JUnit tests of the Java task.

## Customize

This project contains [`skills/README.md`](skills) with information how to change the output: the theme, an area of a page, the rendering of a DITA element, a DITA specialization, or the whole page. 

To install these skills in your AI Agent use: 

```sh
npx skills add oxygenxml-incubator/webhelp-lite --skill 'webhelp-lite-*'
```

A customization ships in a separate DITA-OT plugin that you install next to WebHelp Lite. To change the rendering of DITA elements with no code, give a JSON file of element rendering templates in the DITA-OT project file:

```xml
<param name="webhelp.lite.element-rendering" path="element-rendering.json"/>
```

The [examples site](https://oxygenxml-incubator.github.io/webhelp-lite/)
shows customizations of the application shell and of the content. The source
of each example is in [`examples/`](examples/README.md).

## How it works

A publish runs in five steps:

1. DITA-OT resolves keys, content references, filters, and link text.
2. A Java task starts a JavaScript engine (GraalJS) in the DITA-OT JVM to render the pages.
3. The render draws each page with React: the table of contents, the breadcrumb, and the topic. It writes each page as a static HTML file.
4. The topic renderer selects one React component for each DITA element.
5. In the browser, the page script connects the same components to the HTML that is already on the page. React calls this step *hydration*. After it, the components respond to clicks and keys.

[`docs/architecture/README.md`](docs/architecture/README.md) explains each step and each kind of customization, with one page for each.
[`docs/concepts/index.md`](docs/concepts/index.md) defines the names.

## Develop

```bash
npm install
npm test
```

[`CONTRIBUTING.md`](CONTRIBUTING.md) tells how to make a change.
[`docs/architecture/code-organization.md`](docs/architecture/code-organization.md)
tells where the code is.

## License

This project is licensed under the Apache License 2.0. See the
[LICENSE](LICENSE) file for the full text and the [NOTICE](NOTICE) file for the
third-party software that the plugin holds.

Copyright 2026 Syncro Soft SRL.
