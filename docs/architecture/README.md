# How WebHelp Lite works

WebHelp Lite is the DITA-OT [transtype](../concepts/dita-ot.md#transtype)
`webhelp-lite`. It publishes a DITA map as a static web site. React writes the
HTML of each page at publish time. In the browser, a script hydrates the components to make them interactive.

## The pipeline

| Step | What happens | Page |
|---|---|---|
| 1 | DITA-OT resolves keys, content references, filters, and link text. XSLT steps write the resolved topics and one JSON file with the table of contents. | [`pipeline-dita-ot.md`](pipeline-dita-ot.md) |
| 2 | A Java task starts GraalJS, to run the rendering engine in the DITA-OT JVM. | [`pipeline-graaljs.md`](pipeline-graaljs.md) |
| 3 | The site render draws each page: the header, the table of contents, the breadcrumb, and the topic. | [`pipeline-site.md`](pipeline-site.md) |
| 4 | The topic renderer walks the topic tree: it visits each node in document order, and it renders each DITA element with one React component. | [`pipeline-topic.md`](pipeline-topic.md) |
| 5 | In the browser, the page script attaches React to the HTML, and the controls start to work. | [`pipeline-browser.md`](pipeline-browser.md) |

Steps 2 to 5 do no DITA processing. They read only the output of step 1.

## The customizations

You change the output with a second DITA-OT plugin that you install next to
WebHelp Lite. The plugin
[contributes](../concepts/webhelp.md#contribution), to WebHelp Lite. The procedures are in
[`skills/`](../../skills/README.md).

| You want to | You contribute | Step | Page |
|---|---|---|---|
| Change colours or fonts | A style sheet | 5 | [`customize-theme.md`](customize-theme.md) |
| Change the areas or the layout of a page | A JSX file that draws the pages | 3 | [`customize-pages.md`](customize-pages.md) |
| Change how a DITA element or a specialization renders | A React element component, and an element selector that chooses the elements | 4 | [`customize-elements.md`](customize-elements.md) |

## More

- [`docs/CONSTITUTION.md`](../CONSTITUTION.md): the rules that reject a change.
- [`adr/`](adr/README.md): the decisions that are hard to reverse.
- [`code-organization.md`](code-organization.md): the packages and where code goes.
- [`testing.md`](testing.md): the test suites and CI.
