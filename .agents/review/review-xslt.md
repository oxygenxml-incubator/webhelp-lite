# Review guide: XSLT and Ant files

Run this guide on a change to `*.xsl` or to a `build*.xml` file.

1. **No DITA processing that `preprocess2` does.** The XSLT does not resolve a
   key, a content reference, a filter, a chunk, or a relationship table. It
   reads the output of `preprocess2`.
2. **`html5` templates.** When the `html5` transtype has a template for the
   value, the XSLT imports and calls that template. It does not copy the rule.
3. **Generated values use the `__` prefix.** A value that the renderer needs,
   for example `@__tmFirstUse` or `@__linkTitle`, is an attribute with the `__`
   prefix.
4. **Spec quotes.** A template that implements a DITA rule quotes the rule and
   links to its section in the online DITA 2.0 specification.
5. **`@class` matching.** A template matches `*[contains(@class, ' topic/xref ')]`,
   not the element name.
6. **`html5` output.** The change states how the topic content compares with
   the `html5` output on DITA-OT 4.2 and the latest release.
7. **Non-public templates.** A call to a template of DITA-OT that is not a
   public API has a comment that names the DITA-OT file.
