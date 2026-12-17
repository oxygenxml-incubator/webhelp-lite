## Failure root cause analysis SOP

Everything starts with a failing test where the `webhelp-lite` output differs from the `html5` output of DITA-OT.

**Start every RCA by naming the failing test** you are analyzing (Jest `describe`/`it` title, or full test path). The reader should know which assertion or diff you are explaining before any source or code walkthrough.

Analyze the failure by identifying the deepest root cause possible and write a report with the following sections. 
If the test shows multiple problems:
- analyze each one sequentially and write a report for each
- if more then one problem in the same test:
   - do not do a shallow analysis
   - analyze a few of them but thoroughly
   - the problems that are analyzed should be just mentioned with the test diff quoted and reproduction steps.

### DITA source snippet

- Identify **all** relevant source DITA files and element(s) that trigger the difference (map, referenced topics, conref/conkeyref targets, key definitions, schemes, etc.).
- Quote the smallest useful snippets (as code blocks) from each relevant file, and cite exact file lines.
- If a snippet references another file (e.g. keyref, conref, conkeyref, coderef, map-to-map), include the supporting snippet(s) from those files as well. 
- Explain which DITA construct matters (`draft-comment`, `foreign`, `xref`, `shortdesc`, `note`, table title, generated link text, etc.).

### DITA-OT output

- Identify the `html5` output file of DITA-OT and cite exact file lines when possible. and quote the snippet (as a code block).
- Describe what DITA-OT emitted or intentionally omitted.

### Specified DITA behavior

- Find and quote the sections of the [DITA 2.0 specification](https://dita-lang.org/2.0/dita/resources/oasis-cover) that are relevant for this failure.

### Current behavior

- Quote the diff snippet from the test result (as a code block).
- Identify the XSLT template, parser, component, serializer, or utility responsible for the output, with file and line citations.
- Walk the user through the processing path that makes the fixture fail. At each step note the architectural layer or processing step that is involved. The user is not familiar with the code.
- **Confirm the root cause with boundary logging:** add temporary `console.log` statements at **layer and step boundaries** along that path (for example: after the `core` XSLT, after `ResolvedTopicParser`, after component selection, before serialization). Log the smallest values that explain the divergence (element name, attribute map, resolved `href`, intermediate tree fragment, serializer input).
- Run the failing test (or a minimal repro) and **include representative log output as evidence** in this section (code block or quoted lines). Tie each log line to the step where you placed it and what it proves about current behavior.
- Remove debug logging before commit unless the user asks to keep it.
- Describe what the renderer writes today and how it differs from the DITA-OT output and the specified behavior.

### What needs to change

- Explain the root cause in implementation terms.
- State the required behavior change as a concrete implementation direction.
- If the change intentionally differs from DITA-OT for product reasons, state that tradeoff explicitly.
- For the proposed fix plan, explicitly explain **how each key step is supported by the DITA spec** (cite relevant spec sections for each step, not only a single generic citation). 
- I want a solution that is engineered enough: no corners cut, but also no extra flexibility that nobody need right now.
- The solution must respect the plugins and the dependency direction of [`docs/architecture/code-organization.md`](../../docs/architecture/code-organization.md). Put it in the right plugin. DITA processing goes into the `core` XSLT ([`docs/CONSTITUTION.md`](../../docs/CONSTITUTION.md), rule 1).
- The solution should modify the existing code only if it is broken or not general enough. Otherwise, strive to add new components for missing functionality. 
- Argument that the solution is as generic as the spec requires.
  - For example, do not hardcode particular element names where you should use an attribute value that is shared by many elememts.
  - Make sure it works if the element has a different structure (e.g. linkpool vs individual link elements)
  - Mention tests or snapshots that should be updated or added to make sure the solution generalizes. 

After the per-difference sections, include a short RCA summary listing each difference type and root cause in one or two sentences.

Rules:
- When you quote a DITA snippet, pretty-print it, even when it is written on a single line originally.
- When asked for a RCA, do not also implement the fix unless the user asks for it.
- If the user does not ask you to also modify the code, save the RCA as a Markdown file in `docs/plans/` and include it in your response. 

- If analysis shows the mismatch is a **DITA-OT bug or fixture-generation defect** (the renderer is spec-compliant and the DITA-OT output is wrong), label it as a DITA-OT bug in the RCA. Write an ADR when the output keeps the difference ([`docs/CONSTITUTION.md`](../../docs/CONSTITUTION.md), rule 6).
