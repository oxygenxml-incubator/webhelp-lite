---
name: add-element-component
description: Add or change the React component of one DITA element type in @oxygenxml/webhelp-lite-elements, with a test case. Use when an element renders wrong, renders as plain content, or needs a new look for every publication.
---

# Add or change an element component

Use this skill for a change that every publication gets. For one publication
or one customer, use an element component of a plugin
(`skills/webhelp-lite-element-component`) instead.

## 1. Find the component

Component selection reads the `@class` tokens of the element, the most
specialized first, then the element name (`docs/architecture/pipeline-topic.md`).
A type name becomes a registry name with `R` and PascalCase:
`note` → `RNote`, `lcSingleSelect` → `RLcSingleSelect`.

```bash
grep -rn "export function RNote\b" plugins/elements/src/components/
```

The components are grouped by family in `plugins/elements/src/components/`:
`body-blocks`, `lists-and-task`, `notes`, `phrases`, `tables`, `links`,
`media`, `sections`, `topic-types`, and others. Each family has the test file
`plugins/elements/tests/<family>.test.js`.

## 2. Write the test case first

1. Add a case to the family list in `plugins/elements/tests/element-cases.js`.
   Build the topic tree with `e(tag, classValue, attrs, ...children)`. Give each
   element the `@class` value that DITA-OT writes, with a space at the start
   and at the end, for example `'- topic/note '`.
2. Run the family test. It fails, because `expected-html.json` has no entry:

   ```bash
   npx jest plugins/elements/tests/notes.test.js
   ```

3. Write the expected HTML in `plugins/elements/tests/expected-html.json`,
   under the key `<family>/<case name>`. Write the HTML that the `html5`
   transtype gives the reader, in the structure of the other entries. Do not
   copy the output of your code into the file.
4. When the expected HTML of a case changes on purpose, add the key and the
   reason to `CHANGED` in `element-cases.js`.

## 3. Change the component

Rules (`.agents/review/review-react.md`):

- Read the element from the `node`, `attrs`, and `children` props. Fetch no
  data, and read no file and no global.
- Draw the same markup on the server and in the browser: no `Date`, no random
  number, and no id from a counter. `useId` of React gives a
  stable id.
- Use the semantic Tailwind names or the rules of
  `plugins/elements/styles/*.css`, under `.wh-topic`.
- A new export whose name starts with `R` and an upper-case letter joins the
  registry automatically (`plugins/elements/src/registry.js`).
- Put the component in the file of its subject, for example `tables.jsx`.

## 4. Check

```bash
npx jest plugins/elements
npm run quality
```

Then run the pre-commit order of `AGENTS.md`. When the change can alter the
topic content that a reader sees, publish a map that uses the element with
`html5` and with `webhelp-lite`, and compare the topic content.
