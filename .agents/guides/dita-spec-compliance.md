# DITA specification compliance

Use this guide when you must decide what the output of one DITA element or
attribute is: a bug report says the output is wrong, or you add a component and
need the rule.

DITA-OT does the DITA processing ([ADR 0001](../../docs/architecture/adr/0001-static-site-from-resolved-dita.md)).
So the question is almost never "what does the specification say about keys or
content references". It is "what does the reader see for this element", and
the reference for that is the `html5` transtype of the same DITA-OT install.

## 1. Find the rule

1. Read the element reference of the specification. Each element has a page
   in the online DITA 2.0 specification. Open the page by element name, for
   example [`<hazardstatement>`](https://dita-lang.org/2.0/dita/langRef/base/hazardstatement).
2. Read the rendering expectations of the element, and the attributes that
   change the output (`@type`, `@scope`, `@format`, and similar).
3. Note the link to the section of each sentence that you implement. A component
   or an XSLT template that implements a DITA rule quotes the sentence and links
   to its section in a comment
   ([`coding-instructions.md`](coding-instructions.md)).

## 2. Find the reference output

Publish a small map with the element with `html5` and with `webhelp-lite`, and
compare the topic content:

```bash
dita -i sample.ditamap -f html5 -o out-html5
dita -i sample.ditamap -f webhelp-lite -o out-lite
```

To see both sides, publish a map that uses the element with `html5` and with
`webhelp-lite` ([`dita-ot-setup.md`](dita-ot-setup.md)), and compare the
topic content.

## 3. Decide

| The `html5` output | The specification | Do this |
| --- | --- | --- |
| Follows the specification | Clear | Match `html5`. |
| Differs from the specification | Clear | Match the specification. Record the difference in the change description. |
| Has no rendering for the element | Silent | Render the content of the element as text, with no box. |

A rule that DITA-OT applies before the render, for example a filter, a key
reference, or a content reference, is not a rule of this repository. When the
resolved DITA is wrong, the bug is in DITA-OT or in the core targets
(`plugins/core/dita-ot/`), not in a component.

## 4. Test

Add a case to `plugins/elements/tests/element-cases.js` with the expected HTML
(skill `add-element-component`).

When the comparison shows a failure, follow [`rca.md`](rca.md).
