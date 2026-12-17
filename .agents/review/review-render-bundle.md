# Review guide: render bundle

Run this guide on a change to a module that the render bundle holds, or to
`scripts/build-bundles.mjs`. GraalJS runs the render bundle in the DITA-OT JVM.

1. **No Node API.** The module does not import a Node built-in (`fs`, `path`,
   `url`, `crypto`, `stream`, `buffer`, `process`).
2. **No `require`.** The bundle is one IIFE. The module uses `import` only.
3. **No timer and no network.** The module does not call `setTimeout`,
   `setInterval`, `setImmediate`, or `fetch`.
4. **No file access.** The module reads its input from the `renderSite` input.
   The Java task owns all file reads and writes.
5. **Synchronous render.** The module does not need a promise to finish the
   render. `renderToString` is synchronous.
6. **Polyfills.** A new use of `TextEncoder`, `TextDecoder`, `URL`, or
   `queueMicrotask` works with the polyfills of the bundle.
7. **Guard.** `tests/architecture/render-bundle.test.js` passes on the built
   bundle.
