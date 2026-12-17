# ADR 0005: Render the site in GraalJS, in the DITA-OT JVM

## Status

Accepted.

## Context

The first `webhelp-lite` transtype rendered the site with `node`. A DITA-OT user then needs Node.js on the `PATH`, and the plugin
ships a Node.js program. DITA-OT itself needs only a Java runtime.

GraalJS is a JavaScript engine that runs in a Java virtual machine. The
polyglot jars on Maven Central (`org.graalvm.polyglot:polyglot` and
`org.graalvm.polyglot:js-community`) embed it in any JDK. If the render bundle
runs in GraalJS, the transtype needs no Node.js.

The specification of version 1 named five questions
for a spike. A failed pass condition stops phase 4 of the plan.

## The spike

A small Java program loaded `plugins/webhelp/dist/lib/render-site.js` in one
GraalJS context with no file access, no host access, and no thread creation.
It called `renderSite` with all 25 topics and the landing page of the flowers
input of `plugins/webhelp/tests/inputs/`, and compared the output with the
output of the same bundle in Node.js 22.

The first run failed: the browser build of `react-dom/server` creates a
`TextEncoder` when it loads, and GraalJS has no `TextEncoder`. A UTF-8
`TextEncoder` polyfill in the bundle (`plugins/webhelp/src/server/polyfills.js`)
fixed it. The spike found no other missing name.

## Results

| Question | Result | Pass condition | Pass |
| --- | --- | --- | --- |
| Minimum Java version of the polyglot jars | Java 17. Versions 23.1.13, 24.2.2, and 25.0.5 have Java 17 class files. 23.1.13 and 25.0.5 ran on Temurin 17.0.21 and on OpenJDK 21.0.12. | The Java version of the supported DITA-OT versions: DITA-OT 4.2 needs Java 17. | Yes |
| Size of the jars | 25.0.5: 62 MB in 12 jars. The largest are `js-language` (25.9 MB), `icu4j` (17.6 MB), and `truffle-api` (13.3 MB). 23.1.13: 86 MB. | Write the number. | Yes |
| License of the jars | Universal Permissive License 1.0 for every jar, also MIT for `js-language`, and the Unicode/ICU license for the shadowed `icu4j`. | Compatible with Apache-2.0 distribution. | Yes |
| Render time | See the table below. | Write the numbers. | Yes |
| Same output as `node` | The output JSON, and so the HTML of each page, is byte-identical to Node.js on Java 17 and Java 21, with and without the JIT. | Byte-identical HTML. | Yes |

Render times of the 26 pages of the flowers input, on 4 CPUs with no other
load. "Load" is the evaluation of the bundle. A later render shows the time
after the engine warmed up.

| Engine | Load | First render | 10th render | 20th render |
| --- | --- | --- | --- | --- |
| Node.js 22 | about 0.1 s | 210 ms | 115 ms | 115 ms |
| GraalJS 25.0.5, no JIT (OpenJDK 21) | 2.3 s | 2.6 s | 1.0 s | 1.0 s |
| GraalJS 23.1.13, no JIT (OpenJDK 21) | 2.3 s | 2.7 s | 1.1 s | 1.1 s |
| GraalJS 23.1.13, Graal JIT (OpenJDK 21 with the 23.1.13 compiler jar) | 3.4 s | 6.4 s | 0.5 s | 0.3 s |

On a stock JDK, GraalJS runs with no JIT compiler: the JDK has no JVMCI
compiler. The interpreter renders a page in about 40 ms after the warm-up, and
a publication of 1,000 pages in about 45 s. The Graal JIT renders a page in
about 12 ms after the warm-up, but it compiles first, and it is faster only
after about 250 pages. The compiler jar of 25.0.5 needs the JVMCI of a GraalVM
JDK 25, so on a stock JDK 17 or 21 only the 23.1 compiler works, and it adds
24 MB and three JVM options.

## Decision

- The transtype renders the site in GraalJS, in the DITA-OT JVM.
  `RenderSiteTask` (`plugins/webhelp/dita-ot/java/`) runs the render bundle
  and owns all file access.
- The plugin ships the polyglot jars of version 25.0.5 and no compiler jar.
  The minimum Java version of the plugin is Java 17, the same as DITA-OT 4.2.
- The render runs with no JIT on a stock JDK. On a GraalVM JDK, Truffle uses
  the JIT of the JDK with no configuration.
- The render bundle defines the web APIs that GraalJS does not have in
  `plugins/webhelp/src/server/polyfills.js`. Today that is `TextEncoder`, `TextDecoder`, and `URL`.
- `RenderSiteTask` renders the topics in batches of 200 pages in one context,
  so the engine warms up once.

## Consequences

- A DITA-OT user needs no Node.js. The plugin zip grows by 62 MB.
- A publish takes about 5 s more than with Node.js for a small map: 2.3 s to
  load the bundle and the slower first batch. A large map costs about 40 ms for
  each page.
- `tests/architecture/render-bundle.test.js` runs the bundle in an empty
  JavaScript context, with no web API and no Node API, so a dependency that
  needs one fails in `npm test`. `npm run test:graal` runs it in GraalJS.
- `.agents/guides/graaljs.md` holds the rules for code in the render bundle.
- A later change can add the 23.1 compiler for large publications. It needs no
  change of the render bundle.

## Alternatives rejected

- **Keep `node`.** The user installs and maintains a second runtime, and the
  plugin ships a Node.js program.
- **Polyglot 23.1.13.** It also runs on Java 17, and its compiler jar works on
  a stock JDK. It is 24 MB larger, and 23.1 is an older release line. The JIT
  gain matters only above about 250 pages.
- **Ship the Graal compiler jar.** It needs `--upgrade-module-path` and two
  experimental JVM options on the DITA-OT JVM, which a plugin cannot set for
  the user, and it is slower for a small map.
