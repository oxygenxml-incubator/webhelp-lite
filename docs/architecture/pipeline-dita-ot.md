# Step 1: DITA-OT resolves the DITA

DITA-OT and the XSLT steps of the plugin write the
[resolved DITA](../concepts/dita-ot.md#resolved-dita) and the
[publication data](../concepts/dita-ot.md#publication-data). The later steps
read nothing else ([`docs/CONSTITUTION.md`](../CONSTITUTION.md), rule 1).

| Target | What it does |
|---|---|
| `preprocess2` | DITA-OT resolves keys, content references, filters, link text, and map metadata. |
| `webhelp-lite.normalize` | `normalize-with-class.xsl` runs the normalization of the `dita` transtype. It keeps `@class` and writes no DOCTYPE. |
| `webhelp-lite.html5-text` | `html5-generated-text.xsl` writes the values below. |
| `webhelp-lite.copy-resources` | Copies the images and other non-DITA files. |
| `webhelp-lite.publication-data` | `publication-data.xsl` writes `webhelp-lite-publication.json` with the TOC rules of the `html5` transtype (`toc` mode of `map2html5Impl.xsl`). |

## Values of the `html5` transtype

Some `html5` output does not come from the topic XML. The `html5-text` step
calls the `html5` template that computes the value, and writes the result into
the topic.

| Value | `html5` template | Written as |
|---|---|---|
| Show the trademark symbol on this use | `topic.tm`, mode `mark-tm-in-this-area` | `@__tmFirstUse` on `tm` |
| The text of an `xref` with no text | `topic.xref` | Text in the `xref` |
| The link title of a glossary `term` | `getMatchingGlossdef` | `@__linkTitle` on `term` |

These templates are not a public API of DITA-OT. A new DITA-OT version can
change them, so compare the output with `html5` after an upgrade.
