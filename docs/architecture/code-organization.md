# Code organization

This page is for contributors. It is the one architecture page that names
files and modules. The package split is internal. The public contract of a
customization is in [`skills/`](../../skills/README.md).

## The packages

| Package | Holds | Steps |
|---|---|---|
| `plugins/core` | The XSLT steps, and the topic renderer: `TopicFrame`, the walk of the topic tree, component selection, numbering, the security policy, and the host ports. | 1, 4 |
| `plugins/elements` | The built-in element component of each DITA element, and the content style sheets. | 4 |
| `plugins/webhelp` | The site render, the page templates, the parts, the hooks, the page script, the transtype, and `RenderSiteTask`. | 2, 3, 5 |
| `plugins/templates` | The templates customization, which the plugin `com.oxygenxml.webhelp.lite` holds in `templates/`: the element rendering templates, the rendering primitives, and the XPath expression engine. It imports only `core`, and no package imports it. | 4 |

A package imports only the packages above it in this table, and `templates`
imports only `core` ([`docs/CONSTITUTION.md`](../CONSTITUTION.md), rule 3). A
package imports another package only through the
`exports` of their `package.json`. ESLint checks these rules.

`plugins/core/src/` has one module for each subject, and no folder:

| Module | Holds |
|---|---|
| `topic-frame.jsx` | `TopicFrame`, the topic shell, the footnote list, and `RTitle`. |
| `walk.jsx` | The walk of the topic tree, and the candidate chain of one element. |
| `element-host.jsx` | The HTML attributes that every element gets from its DITA attributes: language, direction, flags, and `dita-after-text`. |
| `content-model.js` | What HTML lets an element hold: a paragraph that holds a block, an element that holds no text. |
| `generated-text.js` | The generated text that the `core` XSLT writes in the language of the content: the labels, the caption words, and the headings. |
| `ports.jsx` | The host ports, component selection (`ElementRegistry`), the element selectors, `useDitaElement`, and `ElementDefault`. |
| `contexts.jsx` | The render contexts: the position of the topic and the state of an element. |
| `numbering.jsx` | The numbering plan of the figures, the tables, and the footnotes. |
| `foreign.jsx` | MathML and the inert SVG image. |
| `children.js` | The lookup of a rendered child, and the text of the children. |
| `dita.js` | The `@class` tokens, the namespaces, the attribute names, and the HTML ids. |
| `routes.js` | The POSIX paths, the routes, the route table, and the safe link href. |
| `security.js` | The render security policy and its deployment configuration. |
| `topic-tree.js`, `types.js` | The shared types. |

The folders of `plugins/webhelp/src/` show where each module runs:

| Folder | Holds | Runs in |
|---|---|---|
| `parts/` | The parts, their class recipes, and the TOC keyboard. | The render and the page script. |
| `page/` | The page contract, the addresses, the host navigation, the runtime of one page, and the page tree with the contributions. | The render and the page script. |
| `server/` | `renderSite`, the publication data, the topic markup, the contribution compiler, the GraalJS entry and polyfills, and the Node render. | The render (GraalJS) and Node only. |

The files at the top are the entry modules: `index.js`, `hooks.jsx`,
`skin.jsx`, and the page script `client.jsx`. The page script imports nothing
from `server/` (`tests/architecture/page-script-closure.test.js`).

Other directories: `tests/` (architecture and port tests), `scripts/`
(bundle and plugin builds), and `skills/` (customization skills).

## Rules

- Write JavaScript with JSDoc, checked by `tsc --checkJs`. Do not use `any` or a new `unknown`.
- Put one subject in each module. Do not split a subject into small files that
  need glue code between them. There is no file size limit and no folder size
  limit.
- An XSLT template that implements a DITA rule quotes the spec and links to its section in the online DITA 2.0 specification.

## Code quality gate

`npm run quality` runs ESLint (`--max-warnings 0`), the JSDoc type check, and
`jscpd` (0 % copied code). A finding that stays has an `eslint-disable-next-line`
comment with its reason, or with its `t-*.md` plan when it is technical debt.
