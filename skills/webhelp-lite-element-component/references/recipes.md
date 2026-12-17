# Element component recipes

**Do this when:** you need an element component for a known kind of
interactive content, for example tabs, a sortable table, or highlighted code,
and you want a module that works.

Each recipe has the DITA source that an author writes, the customization
module, and the limits of the recipe. Each module is complete: it exports
`elements`, and it imports only the allowed packages and the libraries of its
plugin. [`SKILL.md`](../SKILL.md) explains the contract.
[`dita-ot-plugin.md`](../../webhelp-lite-plugin/references/dita-ot-plugin.md)
tells how to package a module and its libraries.

`tests/docs/element-recipes-ui.test.js` renders each recipe of this page,
hydrates it in a DOM, and clicks its controls.

| Recipe | It uses |
| --- | --- |
| [1. Highlight the code of a code block](#1-highlight-the-code-of-a-code-block) | A library (Prism), `@outputclass`, `ElementDefault` with other children |
| [2. Sort the rows of a table](#2-sort-the-rows-of-a-table) | Components for the table, the body, and the cells, which share a React context |
| [3. Show sibling code blocks as tabs](#3-show-sibling-code-blocks-as-tabs) | A container element, `renderNodes`, a state that all tab groups of the page share |
| [4. Render an interactive json-render spec](#4-render-an-interactive-json-render-spec) | A library that you bundle one time, a catalog of safe components |
| [5. Fold a section](#5-fold-a-section) | `ElementDefault` with other children |
| [6. Draw a diagram in the browser](#6-draw-a-diagram-in-the-browser) | A library that runs only in the browser, the inert SVG image |
| [7. Check the steps of a task](#7-check-the-steps-of-a-task) | A state of the reader in browser storage |

[Where the API stops](#where-the-api-stops) lists what an element component
cannot do.

---

## 1. Highlight the code of a code block

**Use case.** A code block shows the keywords, the strings, and the comments
of its language in colours. Docusaurus, MkDocs, and Mintlify do this for each
fenced code block.

**The DITA source.** The author names the language in `@outputclass`, with
the `language-` prefix:

```xml
<codeblock outputclass="language-java">public class Hello { /* A comment */ }</codeblock>
```

**The library.** Prism is a highlighter with no dependency. Make one script
with the Prism core and the languages that your publication uses. The first
line stops the automatic highlight of Prism in the browser. React owns the
markup of the page, and a script that changes it breaks the hydration.

```sh
npm pack prismjs@1.30.0 && tar -xzf prismjs-1.30.0.tgz
{
  echo 'if (typeof window !== "undefined") window.Prism = { manual: true };'
  cat package/components/prism-core.js package/components/prism-clike.js \
      package/components/prism-javascript.js package/components/prism-java.js
} > webhelp-lite/vendor/prism.js
```

Name the script in the catalog of the plugin:

```xml
<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">
  <uri name="webhelp-lite:customization" uri="highlight.jsx"/>
  <uri name="webhelp-lite:library" uri="vendor/prism.js"/>
  <uri name="webhelp-lite:style" uri="highlight.css"/>
</catalog>
```

**The module.** `webhelp-lite/highlight.jsx`:

```jsx
import { ElementDefault, useDitaElement } from '@oxygenxml/webhelp-lite-core';
import Prism from './vendor/prism.js';

const LANGUAGE = /(?:^|\s)language-([\w-]+)(?:\s|$)/;

function HighlightedCode() {
  const { node } = useDitaElement();
  const grammar = Prism.languages[LANGUAGE.exec(node.attrs.outputclass)[1]];
  // A code block with an element in it, for example an xref, keeps the output of WebHelp.
  if (!grammar || node.children.some((child) => child.kind !== 'text')) return <ElementDefault />;
  const text = node.children.map((child) => child.value).join('');
  return <ElementDefault>{renderTokens(Prism.tokenize(text, grammar), 'token')}</ElementDefault>;
}

function renderTokens(tokens, keyPrefix) {
  return tokens.map((token, index) => {
    if (typeof token === 'string') return token;
    const key = `${keyPrefix}-${index}`;
    const content = typeof token.content === 'string' ? token.content : renderTokens([].concat(token.content), key);
    return <span key={key} className={['token', token.type].concat(token.alias ?? []).join(' ')}>{content}</span>;
  });
}

export function elements(elementClass, outputclass) {
  return elementClass.includes(' pr-d/codeblock ') && LANGUAGE.test(outputclass) ? HighlightedCode : null;
}
```

**The style sheet.** `webhelp-lite/highlight.css`:

```css
.codeblock .token.comment { color: #64748b; font-style: italic; }
.codeblock .token.keyword { color: #7c3aed; }
.codeblock .token.string { color: #15803d; }
.codeblock .token.class-name, .codeblock .token.function { color: #1d4ed8; }
```

**What this recipe shows.**

- The element selector reads `@outputclass`, so a code block with no language keeps the output of WebHelp, and no component of this plugin renders it.
- `<ElementDefault>` with children keeps the `<pre>` and the `<code>` of WebHelp, and puts the highlighted tokens in them.
- The tokens are React elements, so the module needs no `dangerouslySetInnerHTML`, and the code text cannot inject markup.
- Prism runs at build time in GraalJS, and again in the browser during the hydration. The two runs make the same tokens.

**Limits.**

- The library is in the contributions script, so each page loads it. The Prism core and three languages are about 50 KB.
- The browser highlights each code block again during the hydration.
- A code block that holds an element, for example `<xref>` or `<ph>`, keeps its plain output.

---

## 2. Sort the rows of a table

**Use case.** The reader clicks a column header to sort the rows by that
column, and clicks again to reverse the order. Data tables in API references
do this.

**The DITA source.**

```xml
<table outputclass="sortable">
  <tgroup cols="2">
    <thead><row><entry>Flower</entry><entry>Days to bloom</entry></row></thead>
    <tbody>
      <row><entry>Rose</entry><entry>60</entry></row>
      <row><entry>Tulip</entry><entry>120</entry></row>
      <row><entry>Daisy</entry><entry>45</entry></row>
    </tbody>
  </tgroup>
</table>
```

**The module.**

```jsx
import { createContext, useContext, useMemo, useState } from 'react';
import { ElementDefault, extractNodeText, useDitaElement } from '@oxygenxml/webhelp-lite-core';

// The sort state of one table, and the parts of that table.
const SortContext = createContext(null);

const SPAN_ATTRIBUTES = ['namest', 'nameend', 'spanname', 'morerows'];

function elementChildren(node, token) {
  return (node.children ?? []).filter((child) => child.kind === 'element' && child.attrs.class.includes(` ${token} `));
}

function SortableTable() {
  const { node } = useDitaElement();
  const [sort, setSort] = useState({ column: -1, ascending: true });
  const parts = useMemo(() => tableParts(node), [node]);
  if (!parts) return <ElementDefault />;
  const sortBy = (column) => setSort((current) => ({ column, ascending: current.column !== column || !current.ascending }));
  return <SortContext.Provider value={{ ...sort, ...parts, sortBy }}><ElementDefault /></SortContext.Provider>;
}

// The head cells of the table with their column, and the bodies of the
// table. Null for a table with spanned cells: its cells do not map to columns.
function tableParts(table) {
  const headCells = new Map();
  const bodies = new Set();
  for (const group of elementChildren(table, 'topic/tgroup')) {
    for (const head of elementChildren(group, 'topic/thead')) {
      for (const row of elementChildren(head, 'topic/row')) {
        elementChildren(row, 'topic/entry').forEach((entry, column) => headCells.set(entry, column));
      }
    }
    elementChildren(group, 'topic/tbody').forEach((body) => bodies.add(body));
  }
  const rows = [...bodies].flatMap((body) => elementChildren(body, 'topic/row'));
  const spanned = rows.some((row) => elementChildren(row, 'topic/entry').some((entry) => SPAN_ATTRIBUTES.some((name) => entry.attrs[name])));
  return spanned || headCells.size === 0 ? null : { headCells, bodies };
}

function SortableBody() {
  const sort = useContext(SortContext);
  const { node, renderNodes } = useDitaElement();
  if (!sort?.bodies.has(node) || sort.column < 0) return <ElementDefault />;
  const text = (row) => extractNodeText(elementChildren(row, 'topic/entry')[sort.column] ?? null);
  const rows = [...elementChildren(node, 'topic/row')].sort((a, b) => text(a).localeCompare(text(b), 'en', { numeric: true }));
  if (!sort.ascending) rows.reverse();
  return <ElementDefault>{renderNodes(rows, `sorted-${sort.column}-${sort.ascending}`)}</ElementDefault>;
}

function SortableHeadCell({ children }) {
  const sort = useContext(SortContext);
  const { node } = useDitaElement();
  const column = sort?.headCells.get(node);
  if (column === undefined) return <ElementDefault />;
  let order = 'none';
  if (sort.column === column) order = sort.ascending ? 'ascending' : 'descending';
  return (
    <ElementDefault>
      <button type="button" className="example-sort" data-order={order} onClick={() => sort.sortBy(column)}>
        {children}
      </button>
    </ElementDefault>
  );
}

export function elements(elementClass, outputclass) {
  if (elementClass.includes(' topic/table ')) return outputclass.split(' ').includes('sortable') ? SortableTable : null;
  if (elementClass.includes(' topic/tbody ')) return SortableBody;
  if (elementClass.includes(' topic/entry ')) return SortableHeadCell;
  return null;
}
```

**The style sheet.**

```css
.example-sort { all: unset; cursor: pointer; font-weight: 600; }
.example-sort[data-order="ascending"]::after { content: " ▲"; }
.example-sort[data-order="descending"]::after { content: " ▼"; }
```

**What this recipe shows.**

- A component of a plugin can change three element types that work together. The table component gives the state in a React context. The body and the cell components read it.
- The table component finds its own body and head cells in its node. A body or a cell of a nested table is not in the context of the outer table, so a nested table does not sort.
- `<ElementDefault>` with children keeps the `<tbody>` and the `<td>` of WebHelp, with the rows in another order and the cell content in a button.
- The rows have the authored order until the reader clicks, so the render and the hydration draw the same markup.

**Limits.**

- A table with a spanned cell does not sort. Its cells do not map to columns.
- The sort compares the text of the cells. A date or a version number needs its own compare function.
- The next candidate gets the props of the element only. The module cannot add `aria-sort` to the `<td>` of WebHelp. The button text and the `data-order` attribute show the order.
- Every `tbody` and `entry` of the publication gets a component of this plugin, which renders `ElementDefault` outside a sortable table.

---

## 3. Show sibling code blocks as tabs

**Use case.** One example in several languages. The reader selects a
language tab, and every tab group of the page shows that language. The
selection stays on the next page. Docusaurus calls this "synced tabs".

**The DITA source.** The author puts the alternatives in a `<div>` with the
`tabs` output class. A figure gives the label of its tab with its title. A
code block with a `language-` output class gives its language as the label.

```xml
<div outputclass="tabs">
  <fig><title>Java</title><codeblock outputclass="language-java">System.out.println("Hi");</codeblock></fig>
  <fig><title>Python</title><codeblock outputclass="language-python">print("Hi")</codeblock></fig>
</div>
```

**The module.**

```jsx
import { useEffect, useId, useSyncExternalStore } from 'react';
import { ElementDefault, extractNodeText, useDitaElement } from '@oxygenxml/webhelp-lite-core';

const STORAGE_KEY = 'example-tabs-label';
const LANGUAGE = /(?:^|\s)language-([\w-]+)(?:\s|$)/;

// The label that the reader selected last, for all tab groups of the page.
// Only an event handler or an effect writes it, so each render at build time
// reads null.
const selection = { label: null, listeners: new Set() };

function select(label) {
  selection.label = label;
  selection.listeners.forEach((listener) => listener());
  try {
    window.localStorage.setItem(STORAGE_KEY, label);
  } catch {
    // The browser storage is not available. The selection stays on this page.
  }
}

function subscribe(listener) {
  selection.listeners.add(listener);
  return () => selection.listeners.delete(listener);
}

function isTitle(child) {
  return child.kind === 'element' && child.attrs.class.includes(' topic/title ');
}

// One tab for each element child: its label and the nodes of its panel.
function tabsOf(node) {
  return node.children.filter((child) => child.kind === 'element').map((child, index) => {
    const title = child.children.find(isTitle);
    if (title) return { label: extractNodeText(title), nodes: child.children.filter((grandchild) => grandchild !== title) };
    const language = LANGUAGE.exec(child.attrs.outputclass ?? '');
    return { label: language ? language[1] : `Tab ${index + 1}`, nodes: [child] };
  });
}

function Tabs({ id }) {
  const { node, renderNodes } = useDitaElement();
  const baseId = useId();
  const tabs = tabsOf(node);
  const label = useSyncExternalStore(subscribe, () => selection.label, () => null);
  useEffect(() => {
    if (selection.label !== null) return;
    let stored = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      // The browser storage is not available.
    }
    if (stored) select(stored);
  }, []);
  if (tabs.length < 2) return <ElementDefault />;
  const active = Math.max(0, tabs.findIndex((tab) => tab.label === label));
  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = (active + step + tabs.length) % tabs.length;
    select(tabs[next].label);
    document.getElementById(`${baseId}-tab-${next}`)?.focus();
  };
  return (
    <div id={id} className="example-tabs">
      <div role="tablist" className="example-tabs__list" onKeyDown={onKeyDown}>
        {tabs.map((tab, index) => (
          <button
            key={tab.label}
            type="button"
            role="tab"
            id={`${baseId}-tab-${index}`}
            aria-selected={index === active}
            aria-controls={`${baseId}-panel-${index}`}
            tabIndex={index === active ? 0 : -1}
            onClick={() => select(tab.label)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, index) => (
        <div key={tab.label} role="tabpanel" id={`${baseId}-panel-${index}`} aria-labelledby={`${baseId}-tab-${index}`} hidden={index !== active}>
          {renderNodes(tab.nodes, `tab-${index}`)}
        </div>
      ))}
    </div>
  );
}

export function elements(elementClass, outputclass) {
  return elementClass.includes(' topic/div ') && outputclass.split(' ').includes('tabs') ? Tabs : null;
}
```

**The style sheet.**

```css
.example-tabs__list { display: flex; gap: 0.25rem; border-bottom: 1px solid var(--wh-border, #cbd5e1); }
.example-tabs__list [role="tab"] { padding: 0.25rem 0.75rem; border: 0; background: none; cursor: pointer; }
.example-tabs__list [aria-selected="true"] { border-bottom: 2px solid currentColor; font-weight: 600; }
```

**What this recipe shows.**

- The container component reads its children in the topic tree, and renders each panel with `renderNodes`. Component selection renders the nodes of a panel, so the code blocks get the highlight of recipe 1 when both plugins are installed.
- Each panel is in the HTML of the page, so the search of the browser and the print of the page show all panels.
- The selection is in the module, and not in the component. All tab groups of the page read it with `useSyncExternalStore`, which gives null during the render at build time and during the hydration. The effect reads the browser storage after the hydration.

**Limits.**

- The tabs replace the `<div>` of WebHelp. A figure in a tab loses its caption and its number.
- The author must put the alternatives in a container. An element component reads only its own node and its children ([`docs/CONSTITUTION.md`](../../../docs/CONSTITUTION.md), rule 2). It cannot group the code blocks that follow it. To make tabs from the code blocks that follow each other with no container, select `topic/body` and `topic/section`, and group the runs of code blocks in `<ElementDefault>` with other children. That component renders each body and section of the publication.
- The page shows the first tab until the hydration ends. Then it shows the stored selection.

---

## 4. Render an interactive json-render spec

**Use case.** A writer, or an AI agent, describes a small interactive view as
JSON in the topic. A developer gives a catalog of safe components. The JSON can
use only the components of the catalog. [json-render](https://github.com/vercel-labs/json-render)
(`@json-render/react`) gives the spec format, the validation, and the state.

**The DITA source.** The author writes the spec in a code block with the
`json-render` output class. A `setState` action changes the state, and a
`visible` condition reads it:

```xml
<codeblock outputclass="json-render">{
  "root": "card",
  "state": { "plan": "basic" },
  "elements": {
    "card": { "type": "Card", "props": { "title": "Choose a plan" }, "children": ["basic", "pro", "basicText", "proText"] },
    "basic": { "type": "Button", "props": { "label": "Basic" }, "children": [], "on": { "press": { "action": "setState", "params": { "statePath": "/plan", "value": "basic" } } } },
    "pro": { "type": "Button", "props": { "label": "Pro" }, "children": [], "on": { "press": { "action": "setState", "params": { "statePath": "/plan", "value": "pro" } } } },
    "basicText": { "type": "Text", "props": { "text": "Basic: 5 projects." }, "children": [], "visible": { "$state": "/plan", "eq": "basic" } },
    "proText": { "type": "Text", "props": { "text": "Pro: unlimited projects." }, "children": [], "visible": { "$state": "/plan", "eq": "pro" } }
  }
}</codeblock>
```

**The library.** json-render is several npm packages, with `zod`. Bundle them
one time into one script. Keep React out of the script: the loader gives it the
React of the page. Define `process.env.NODE_ENV`, because GraalJS has no
`process`.

```sh
npm install @json-render/core@0.21.3 @json-render/react@0.21.3 zod esbuild
cat > entry.js <<'EOF'
export { JSONUIProvider, Renderer, defineRegistry } from '@json-render/react';
export { schema } from '@json-render/react/schema';
export { defineCatalog } from '@json-render/core';
export { z } from 'zod';
EOF
npx esbuild entry.js --bundle --format=cjs --platform=neutral --main-fields=module,main \
  --external:react --external:react/jsx-runtime \
  --define:process.env.NODE_ENV='"production"' --minify --outfile=webhelp-lite/vendor/json-render.cjs
```

Name `vendor/json-render.cjs` in a `webhelp-lite:library` entry. The `.cjs`
extension tells the build that the script is CommonJS, so the build does not
compile it again. A bundle of some megabytes takes about one minute to compile
in GraalJS.

**The module.**

```jsx
import { useMemo } from 'react';
import { ElementDefault, useDitaElement } from '@oxygenxml/webhelp-lite-core';
import { JSONUIProvider, Renderer, defineCatalog, defineRegistry, schema, z } from './vendor/json-render.cjs';

// The components that a spec can use. A spec that names another component,
// or gives a prop of another type, does not validate.
const catalog = defineCatalog(schema, {
  components: {
    Card: { props: z.object({ title: z.string() }), description: 'A box with a title.' },
    Button: { props: z.object({ label: z.string() }), description: 'A button. It emits press.' },
    Text: { props: z.object({ text: z.string() }), description: 'A paragraph of text.' },
  },
  actions: {},
});

const { registry } = defineRegistry(catalog, {
  components: {
    Card: ({ props, children }) => (
      <section className="example-json-card"><h4>{props.title}</h4>{children}</section>
    ),
    Button: ({ props, emit }) => <button type="button" onClick={() => emit('press')}>{props.label}</button>,
    Text: ({ props }) => <p>{props.text}</p>,
  },
});

function JsonRenderBlock() {
  const { node } = useDitaElement();
  const text = node.children.map((child) => (child.kind === 'text' ? child.value : '')).join('');
  const spec = useMemo(() => validSpec(text), [text]);
  // An invalid spec shows its source, so the author sees the mistake.
  if (!spec) return <ElementDefault />;
  return (
    <JSONUIProvider registry={registry} initialState={spec.state ?? {}}>
      <Renderer spec={spec} registry={registry} />
    </JSONUIProvider>
  );
}

// The catalog checks the type and the props of each element. Its result
// data has no `on` and no `state` keys, so the parsed spec renders.
function validSpec(text) {
  try {
    const spec = JSON.parse(text);
    return catalog.validate(spec).success ? spec : null;
  } catch {
    return null;
  }
}

export function elements(elementClass, outputclass) {
  return elementClass.includes(' pr-d/codeblock ') && outputclass.split(' ').includes('json-render') ? JsonRenderBlock : null;
}
```

**The style sheet.** The site style sheet resets the style of a button, so
give the components of the catalog their own rules:

```css
.example-json-card { margin: 1rem 0; padding: 0.75rem 1rem; border: 1px solid #cbd5e1; border-radius: 0.5rem; }
.example-json-card button { margin-inline-end: 0.5rem; padding: 0.125rem 0.75rem; border: 1px solid #2563eb; border-radius: 9999px; color: #1d4ed8; }
```

**What this recipe shows.**

- A library that you bundle one time can use React, because the loader gives it the React of the page. React must be external in the bundle, or the hooks of the library break.
- The spec is data. `JSON.parse` runs no code. The catalog validates the type of each element and its props. The registry draws each component with React, so a spec cannot inject markup, a script, or an event handler.
- The provider gets no action handler and no `navigate` function. A spec can run only the built-in state actions of json-render, and it cannot open a URL.
- The view renders at build time, so the page shows it before the hydration. The buttons work after the hydration.

**Limits.**

- The bundle is about 500 KB, because `zod` is large. Each page loads it in the contributions script, also a page with no spec.
- A component of the catalog that writes a URL must use `useLinkUrl()` or `useResourceUrl()`. The URL must pass the [render security policy](../../../docs/concepts/rendering.md#render-security-policy).
- Each element of a spec needs `children`, also an empty list. A spec with no `children` on an element does not validate, and shows its source.
- json-render 0.21.3 declares React 19 as its peer dependency. WebHelp Lite renders it with React 18, and `tests/docs/element-recipes-ui.test.js` does not run json-render. Test the plugin with your version of json-render.

---

## 5. Fold a section

**Use case.** A long section shows only its title until the reader opens it.
GitBook and Docusaurus show a "details" block.

**The DITA source.**

```xml
<section outputclass="collapsible"><title>Advanced options</title><p>Set the cache size.</p></section>
```

**The module.**

```jsx
import { ElementDefault, useDitaElement } from '@oxygenxml/webhelp-lite-core';

function isTitle(child) {
  return child.kind === 'element' && child.attrs.class.includes(' topic/title ');
}

function FoldedSection() {
  const { node, renderNodes } = useDitaElement();
  const title = node.children.find(isTitle);
  if (!title) return <ElementDefault />;
  return (
    <ElementDefault>
      <details className="example-fold">
        <summary>{renderNodes([title], 'summary')}</summary>
        {renderNodes(node.children.filter((child) => child !== title), 'content')}
      </details>
    </ElementDefault>
  );
}

export function elements(elementClass, outputclass) {
  return elementClass.includes(' topic/section ') && outputclass.split(' ').includes('collapsible') ? FoldedSection : null;
}
```

**The style sheet.** A heading is a block, so it starts a new line after the
marker of the summary:

```css
.example-fold > summary { cursor: pointer; }
.example-fold > summary > :is(h2, h3, h4, h5, h6) { display: inline; }
```

**What this recipe shows.**

- `<ElementDefault>` with children keeps the `<section>` of WebHelp, its `id`, and its heading level. The title renders inside the section, so it is a section heading in the outline.
- The `<details>` element needs no script, so the section folds also before the hydration.

**Limits.**

- A link to an element inside a closed section opens the section only in a browser that supports this behavior of `<details>`.

---

## 6. Draw a diagram in the browser

**Use case.** The author writes a Mermaid diagram in a code block. The page
shows the diagram. Docusaurus and MkDocs do this.

**The DITA source.**

```xml
<codeblock outputclass="language-mermaid">graph LR; Draft --> Review --> Publish</codeblock>
```

**The library.** Mermaid needs a DOM to measure the text, so it cannot draw
in GraalJS at build time. Do not use `mermaid.min.js` of the npm package: it
expects that its top-level `var` is a global, and a library runs in a function.
Bundle Mermaid one time into one CommonJS script, and name
`vendor/mermaid.cjs` in a `webhelp-lite:library` entry:

```sh
npm install mermaid@11.17.2 esbuild
echo "export { default } from 'mermaid';" > entry.js
npx esbuild entry.js --bundle --format=cjs --platform=browser --minify --outfile=webhelp-lite/vendor/mermaid.cjs
```

**The module.** The module imports the library in an effect, with `import()`.
The build compiles `import()` to a `require` that runs only when the effect
runs, in the browser. The render at build time and the hydration draw the code
block. After the hydration, the component draws the diagram. The SVG of Mermaid
renders as an image with a `data:` URL, so it runs no script, as an inline SVG
of DITA does.

```jsx
import { useEffect, useId, useState } from 'react';
import { ElementDefault, extractNodeText, useDitaElement } from '@oxygenxml/webhelp-lite-core';

function MermaidDiagram() {
  const { node } = useDitaElement();
  const diagramId = `diagram-${useId().replace(/[^\w-]/g, '')}`;
  const [svg, setSvg] = useState(null);
  const source = extractNodeText(node);
  useEffect(() => {
    let current = true;
    import('./vendor/mermaid.cjs').then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', flowchart: { htmlLabels: false } });
      return mermaid.render(diagramId, source);
    }).then((result) => {
      if (current) setSvg(result.svg);
    }).catch(() => {
      // A diagram with an error keeps its source.
    });
    return () => { current = false; };
  }, [diagramId, source]);
  if (svg === null) return <ElementDefault />;
  return <img className="example-diagram" alt={source} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} />;
}

export function elements(elementClass, outputclass) {
  return elementClass.includes(' pr-d/codeblock ') && outputclass.split(' ').includes('language-mermaid') ? MermaidDiagram : null;
}
```

**What this recipe shows.**

- A library that needs the browser runs only in an effect. The render at build time never imports it.
- The output of a library that is markup becomes an image. The module needs no `dangerouslySetInnerHTML`.

**Limits.**

- The page shows the source of the diagram until the hydration ends.
- The Mermaid script is about 3.5 MB, and each page loads it in the contributions script.
- `tests/docs/element-recipes-ui.test.js` replaces Mermaid with a small library that writes an SVG. It does not run Mermaid. Open a page in a browser to test the diagram.

---

## 7. Check the steps of a task

**Use case.** The reader checks each step of a procedure when it is done. The
checks stay when the reader opens the page again.

**The DITA source.** Each task with steps gets the checks. The steps need an
`@id`, so a check stays with its step when the author adds a step.

```xml
<steps>
  <step id="dig"><cmd>Dig a hole.</cmd></step>
  <step id="plant"><cmd>Put the plant in the hole.</cmd></step>
</steps>
```

**The module.**

```jsx
import { useEffect, useState } from 'react';
import { ElementDefault } from '@oxygenxml/webhelp-lite-core';

// The storage key of one step. Call it only in an effect or in an event
// handler: the render at build time has no window.
function storageKey(id) {
  return `example-step:${window.location.pathname}#${id}`;
}

function CheckedStep({ id, children }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    try {
      setDone(window.localStorage.getItem(storageKey(id)) === 'done');
    } catch {
      // The browser storage is not available.
    }
  }, [id]);
  if (!id) return <ElementDefault />;
  const toggle = (event) => {
    setDone(event.target.checked);
    try {
      window.localStorage.setItem(storageKey(id), event.target.checked ? 'done' : '');
    } catch {
      // The browser storage is not available. The check stays until the page closes.
    }
  };
  return (
    <ElementDefault>
      <input type="checkbox" className="example-step-check" aria-label="Done" checked={done} onChange={toggle} />
      {children}
    </ElementDefault>
  );
}

export function elements(elementClass) {
  return elementClass.includes(' task/step ') ? CheckedStep : null;
}
```

**The style sheet.**

```css
.example-step-check { margin-inline-end: 0.5rem; vertical-align: middle; }
```

**What this recipe shows.**

- The component reads the window and the browser storage only in an effect and in an event handler, so the render and the hydration draw the same markup.
- `<ElementDefault>` with children keeps the `<li>` of WebHelp, and adds the check before the content of the step.

**Limits.**

- The page shows no check until the hydration ends.

---

## Where the API stops

These changes need code outside an element component, or they are not
possible:

- **Group siblings with no container.** An element component reads only its own node and its children. A component of the parent element can group its children, as recipe 3 tells.
- **Give other props to the next candidate.** `ElementDefault` changes the children only. A built-in component writes only the attributes that it knows, so a new prop does not reach the HTML. Wrap the output, or draw the element yourself.
- **Load a library only on the pages that use it.** Each page loads the contributions script with all libraries. A large library adds to the load time of every page ([`t-contribution-libraries-on-demand.md`](../../../docs/plans/t-contribution-libraries-on-demand.md)).
- **Render at build time only.** Each element component also runs in the browser during the hydration. A component cannot keep its build-time output and skip the browser render.
- **Select by another attribute.** The element selector gets the `@class` and the `@outputclass` values. To decide by another attribute, read `node.attrs` in the component and render `ElementDefault` for the other elements.
- **Read another file or a key.** DITA-OT resolves the keys and the content references. An element component does not load a file ([`docs/CONSTITUTION.md`](../../../docs/CONSTITUTION.md), rule 2).
