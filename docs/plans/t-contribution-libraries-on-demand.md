# Load the libraries of a contribution on demand

**Status:** technical debt plan.

## Problem

- A [contribution](../concepts/webhelp.md#contribution) can include a library, for example a highlighter or a diagram tool.
- The `webhelp` site render writes each library into the contributions script.
- Each page loads the contributions script before the page script.
- So each page loads each library, also a page that uses no component of the library.
- The bundles of the element component recipes are large: json-render is about 500 KB, and Mermaid is about 3.5 MB.

## Fix

- Write each library to its own site file, for example `webhelp-lite/libraries/<n>-<name>.js`.
- Keep the customization modules in the contributions script.
- At build time, record the libraries that the render of each page imports, and write their files in the page.
- In the browser, load the files of the page before the page script, so the hydration finds each library that the render imported.
- Load a library that a module imports only with `import()` when the import runs, so a library that only an effect needs does not delay the hydration.

## Done when

- A page that renders no component of a library does not load the library.
- The pages still open from disk ([`docs/CONSTITUTION.md`](../CONSTITUTION.md), rule 9).
- The element component recipes hydrate with no mismatch.
