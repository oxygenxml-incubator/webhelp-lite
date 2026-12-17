# Glossary term text of the `html5` transtype

**Status:** technical debt plan.

## Problem

- The `html5` transtype writes the surface form of a glossary entry for the first `term` that refers to the entry with no text of its own.
- It writes the acronym or the `glossterm` for the next uses.
- The resolved DITA has the `glossterm` text in each such `term`, because `preprocess2` writes it.
- The normalization removes `@keyref` and the `<?ditaot gentext?>` processing instruction, so `html5-generated-text.xsl` cannot tell a generated text from an author text.
- A reader sees the `glossterm` where the `html5` output shows the surface form.

## Fix

- Read the key reference and the processing instruction in `webhelp-lite.html5-text` before the normalization removes them, or keep them on the term with the `__` prefix.
- Run the display text rule of `topic.term` and write the text into the `term`.

## Done when

- A `term` that refers to a glossary entry with a surface form shows the same text as the `html5` output.
