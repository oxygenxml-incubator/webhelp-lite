# GraalJS

Use this guide when a change reaches the render bundle: a new dependency of
`renderSite`, a new web API in a module that the render loads, or a change to
`scripts/build-bundles.mjs`. The `webhelp-lite` transtype runs the render
bundle in GraalJS, in the DITA-OT JVM, with no Node.js.

## What GraalJS has

GraalJS runs ECMAScript. It has no Node API and no web API: no `require`, no
`process`, no `fs`, no `fetch`, and no timer. The render bundle adds `URL`,
`URLSearchParams`, `TextEncoder`, and `TextDecoder` (`polyfills.js` of
`webhelp`), and a customization module can use them. The render
context of `RenderSiteTask` also has no file access, no host access, and no
thread creation (`docs/architecture/pipeline-graaljs.md`).

## Rules for code that the render bundle holds

1. Import no Node built-in module. `scripts/lib/render-bundle.mjs` fails the
   build when the bundle holds one, also when a package maps it to an empty
   module.
2. Call no `fetch` and no timer. `renderToString` is synchronous, so the render
   needs neither. `tests/architecture/render-bundle.test.js` fails on a call.
3. Use a web API only when `plugins/webhelp/src/server/polyfills.js` defines
   it. To add one, define it there, only when the engine has none, and add the
   name to the comment of the module. The module is the only file of
   `@oxygenxml/webhelp-lite` with side effects (`sideEffects` in
   `plugins/webhelp/package.json`), so the bundler keeps it.
4. Keep the input and the output of `renderSite` as JSON text. The Java side
   owns all file access.

## Check a change

```sh
npm run build
npx jest tests/architecture/render-bundle.test.js tests/architecture/render-closure.test.js
```

The render bundle test runs the bundle in an empty JavaScript context, with no
web API and no Node API, and compares the output with `renderSiteFiles` in
Node. An empty context is close to GraalJS, but it is not GraalJS. After a
change of a dependency, also run the bundle in GraalJS: `npm run build:plugin`,
then `npm run test:graal`.

## Debug a render that fails in GraalJS and not in Node

1. Run the render in GraalJS with the input of the failure:
   `npm run test:graal` for the test input, or `RenderSiteCommand`
   (`docs/architecture/pipeline-graaljs.md`) for your own input. Read the JavaScript
   stack trace: GraalJS names the source module of the bundle in each frame.
2. A `ReferenceError` names a global that GraalJS does not have. Find the
   module that uses it:

   ```bash
   grep -n "TheMissingName" plugins/webhelp/dist/lib/render-site.js | head
   ```

   Remove the use from the render path, or define the name in
   `plugins/webhelp/src/server/polyfills.js` when a dependency needs it.
3. A different output with no error is a difference of the engine. Compare the
   two sites file by file (`npm run test:graal` prints the files). Look for code
   that depends on a property order, a locale (`toLocaleString`,
   `localeCompare` with no locale), the time zone, or a regular expression
   feature.
4. Reproduce the case in `tests/architecture/render-bundle.test.js` when the
   empty JavaScript context shows it, so `npm test` catches it next time.

## Results of the spike

[`docs/architecture/adr/0005-graaljs.md`](../../docs/architecture/adr/0005-graaljs.md)
records the version of the polyglot jars, the minimum Java version, the jar
size, the licenses, and the render times.
