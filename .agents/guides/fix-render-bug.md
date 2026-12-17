# Fix a render bug

Use this guide when a page shows wrong content, wrong structure, or a wrong
link, or when a page fails to hydrate. Follow the steps in order. The response
of the fix needs an RCA ([`rca.md`](rca.md)).

## 1. Reproduce

Find the smallest input that shows the bug:

1. Publish the map of the report with `webhelp-lite` and with `html5`
   ([`dita-ot-setup.md`](dita-ot-setup.md)).
2. Find the page and the element. Compare the two outputs.
3. Read the resolved DITA of the element in the temporary directory
   (`--clean.temp=no`, then `<temp>/webhelp-lite-resolved/`).
4. Reduce the map and the topic until only the failing element is left.

## 2. Find the layer

The data passes these layers in order. The first layer whose output is wrong
has the bug:

| Layer | Check | Code |
| --- | --- | --- |
| DITA-OT `preprocess2` | The resolved DITA of `-f dita` is wrong too. | Not this repository. Report it to DITA-OT. |
| Core targets | `<temp>/webhelp-lite-resolved/` or `webhelp-lite-publication.json` is wrong, and `-f dita` is right. | `plugins/core/dita-ot/xsl/` |
| Topic tree | The page state (`#webhelp-lite-page`) has a wrong node. | `plugins/webhelp/src/server/topic-markup.js` |
| Component selection | The element renders with the wrong component. | `plugins/core/src/ports.jsx`, `plugins/elements/src/registry.js` |
| Element component | The component is right, and its markup is wrong. | `plugins/elements/src/components/` |
| Element component of a plugin | The element selector of a plugin gives an element component for the element. | The customization module of the plugin. |
| Page and hooks | The table of contents, the breadcrumb, the pager, or the outline is wrong. | `plugins/webhelp/src/server/publication.js`, `plugins/webhelp/src/page/runtime.jsx` |
| Hydration | The server HTML is right, and the page changes or warns after the page script ran. | The component reads a value that differs between the render and the browser. |

## 3. Write the failing test

Write the test before the fix, at the layer of the bug:

| Layer | Test |
| --- | --- |
| Core targets | A publish of a small map with `html5` and `webhelp-lite` |
| Topic tree | `plugins/webhelp/tests/resolved-topic-parser.test.js` |
| Component selection, element component | A case in `plugins/elements/tests/element-cases.js` |
| Page and hooks | `plugins/webhelp/tests/` |
| Hydration | A case in `plugins/webhelp/tests/static-page-hydration-ui.test.js` |

Run it and see it fail for the reason of the bug.

## 4. Fix

- Fix the cause, not the symptom. Do not add a special case for one input when
  a rule is wrong.
- Keep the fix in the layer of the bug. A component does not repair the output
  of the core targets.
- A fix of a component must also render the same in the browser: no date, no
  random value, and no counter.

## 5. Check

1. The new test passes, and every test of the plugin passes.
2. When the fix can change the topic content, publish a map that uses the
   element with `html5` and with `webhelp-lite`, and compare the topic content.
3. Run the pre-commit order of `AGENTS.md`.
4. Write the RCA ([`rca.md`](rca.md)).
