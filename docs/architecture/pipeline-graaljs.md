# Step 2: A Java task starts the JavaScript render

React is JavaScript, and DITA-OT runs in a JVM. An Ant task of the plugin runs
the
[render bundle](../concepts/webhelp.md#render-bundle) in GraalJS, so a user
needs no Node.js ([ADR 0005](adr/0005-graaljs.md)).

```text
The Ant task:
  read the publication data and the contributions
  start one GraalJS context, load lib/render-site.js
  for each batch of 200 topics:
    render the batch: input JSON → output JSON → write the files
  copy the assets and the images
```

The Java code reads and writes the files. The JavaScript reads and writes only
strings. The GraalJS context has no file access, no host access, and no
threads.

The bundle is one script that esbuild builds. GraalJS has no web API and no Node.js API, so the bundle holds no Node.js
module, calls no `fetch`, and uses no timer. `npm run test:graal` checks that
GraalJS and Node.js render the same site.
[`.agents/guides/graaljs.md`](../../.agents/guides/graaljs.md) has the rules
for code in the bundle.

A page takes about 40 ms after a warm-up of a few seconds
([ADR 0005](adr/0005-graaljs.md#results)).
