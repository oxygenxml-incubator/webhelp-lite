# Testing

The repository has no DITA fixture corpus. A test builds its input in code
(`tests/util/topic-tree-builders.js`), or reads the flowers sample in
`plugins/webhelp/tests/inputs/`.

| Command | Needs | Runs |
|---|---|---|
| `npm test` | Node.js | The unit tests of the packages, the port tests, the architecture guards, the Markdown link check, the skill sample test, and the element component recipe tests. |
| `npm run test:webhelp` | Node.js, Chromium | The `webhelp` tests, then hydration in Chromium with no warning. |
| `npm run test:graal` | Java 17, Maven, `npm run build:plugin` | The GraalJS render writes the same site as the Node.js render. |
| `DITA_OT_HOME=<dir> JAVA_HOME=<dir> npm test` | DITA-OT, Java 17 | `npm test`, and the `core` tests that run `publication-data.xsl` and the `html5` text target with the Saxon of DITA-OT. Without the two variables, these tests are skipped. |
| `npm run test:examples -- --dita-ot <dir> --input <flowers.ditamap>` | DITA-OT, Java 17, `npm run build:plugin`, Chromium | Each plugin of `plugins/webhelp/examples/dita-ot-plugins/` installs, publishes the map, and works in the browser. |

A file that ends in `-ui.test.js` runs in jsdom. Every other test runs in plain
Node.js, as the render does.

`tests/architecture/` holds the guards. They fail when a module names a slot or
a key resolver, when a bundle holds an XML parser other than `saxes`, when the
page script holds `saxes`, Sucrase, or render code, when the render bundle
cannot run in GraalJS, or when a Markdown link does not resolve.

The examples in `examples/` are not part of a test command. Each example has a
browser check script that its `README.md` tells how to run.
`.github/workflows/pages.yml` publishes all the examples at each push to
`main`, so a change that breaks the publish of an example fails that workflow.

`.github/workflows/ci.yml` runs on each pull request and on each push to
`main`. It runs `npm run quality`, `npm test`, `npm run test:webhelp`,
`npm run build:plugin` with the JUnit tests of the Java task, and
`npm run test:graal`.
