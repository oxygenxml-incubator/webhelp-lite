# Coding instructions

These coding instructions are mandatory for every coding task in this
repository. Read this file in full before you write code.

## Where code goes

- Read [`docs/CONSTITUTION.md`](../../docs/CONSTITUTION.md) and
  [`docs/architecture/code-organization.md`](../../docs/architecture/code-organization.md) first.
- DITA processing goes into the `core` XSLT. No JavaScript module resolves a
  key, a content reference, a filter, or link text.
- A plugin imports only the plugins below it: `core` ← `elements` ←
  `templates` ← `webhelp`.
- A plugin imports another plugin only through the entries of its
  `package.json` `exports`.
- A host changes the render through a host port only
  ([host port](../../docs/concepts/rendering.md#host-port)).
  Do not add a special case for one host.
- No module names a slot, a planned node, a key resolver, or a glossary
  loader. `tests/architecture/no-planning.test.js` enforces this.

## The `@class` rule

- Select by `@class` tokens, not by element names, in `core`. A specialized
  element then renders as its base element.
- An element component in `elements` can name its element. The registry maps
  each element type to one component.
- Read `@class` with `DitaClass` (`dita.js` of `core`).

## JSDoc

- Add JSDoc to every function, method, class, and type that you add or change.
  Document the intent, the parameters, and the return value.
- Put every JSDoc tag on its own line. A block such as
  `/** @param {string} name @returns {number} */` documents only the first tag.
- Never write a DITA attribute name as `{@code @class}` or `{@code @type}` in a
  JSDoc comment. TypeScript reads the `@` as the start of a JSDoc tag. Write
  `` `@class` `` in Markdown backticks.
  `@template`, `@this`, `@enum`, `@constructor`, and `@callback` need the same
  treatment.

## Types

- Do not use `any`. Do not add `unknown`. Fix a type error by naming the type,
  not by widening it.
- Do not use `@ts-ignore` or `@ts-expect-error`.
- Prefer a typedef to a bare `{object}`.
- `npm run quality` fails on one type error and on one weak type (`any`, `*`,
  `unknown`).
- A cast is allowed only where a value enters from outside the type system:
  `JSON.parse`, the DOM, a Node API, or a Java call. Put a comment on the cast
  that names the contract.
- If you think that a position cannot be typed, stop and ask. Name the file,
  the line, what you tried, and the compiler output.

## Files

- There is no file size limit and no folder size limit. Split a file only
  when it holds two subjects.
- One subject for each module. Keep the small concepts of one subject in one
  file. Do not make a file for a typedef, a constant, or a one-function helper.
- Do not write glue code: a re-export module for one file, a typedef that
  repeats another typedef, or a wrapper that only forwards its arguments.
- Put private helpers at the end of the file, after the public API.

## Tests

- Add a test in the same change as the code.
- Unit and port tests build topic trees in the test file. The repository holds
  no DITA fixture corpus.
- A test of a React component renders it with `renderToString` or with
  `@testing-library/react` and checks the HTML.
- A test file that needs a DOM ends in `-ui.test.js`.

## React

- The code supports React 18 and later. Use `useId` for a generated id.
- The server render and the page script render the same tree. Do not read
  `Date`, a random number, or `window` during the render.
- An element component reads only its node and its children. It does not fetch
  data.

## DITA specification

- When you implement a rule from the DITA specification, quote the rule in a
  comment. Link to its section in the online specification, for example
  [`@format`](https://dita-lang.org/2.0/dita/archSpec/base/theformatattribute).

## Follow-up work

- Fix the findings of a quality review in the same session.
- If you leave work for later, write a `t-*.md` plan in `docs/plans/`. Do not
  only mention it in the response.
