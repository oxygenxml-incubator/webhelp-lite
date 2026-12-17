# Constitution

These rules reject a change. A change that breaks a rule is not merged.
[`architecture/README.md`](architecture/README.md) introduces the pipeline and
the names that the rules use.

1. **DITA-OT does the DITA processing.** No code in this repository resolves
   keys, content references, filters, chunks, link text, or map metadata. If
   the render needs a value that DITA processing computes, an XSLT step of
   [step 1](architecture/pipeline-dita-ot.md) computes it. The step uses the
   `html5` template of DITA-OT when one exists.
2. **The render input is a fully resolved topic.** The repository has no
   concept of topic planning, of a slot, or of a reference that resolves later.
   A component reads only its own node and its children. It does not load
   another file and does not ask for a key.
3. **Dependencies go in one direction:** `core` ← `elements` ← `webhelp`,
   and `core` ← `templates`
   ([`code-organization.md`](architecture/code-organization.md)). The topic
   renderer holds no code of the site. No package imports `templates`: it is
   an optional plugin.
4. **No special case for one application.** A
   [host](concepts/rendering.md#host) changes the output through the host
   ports only.
5. **The transtype needs no Node.js.** The build-time JavaScript runs in
   GraalJS in the DITA-OT JVM. Node.js is a development tool of this
   repository only.
6. **The `html5` transtype is the reference.** A difference from the `html5`
   output that a reader can see is a bug, unless an ADR accepts it.
7. **One implementation of each control.** The server render and the page
   script render the same React tree. The page script runs no DITA processing.
8. **Agents can change the output.** One element changes through one element
   component of a plugin. A customization
   never needs a fork of this repository or a build of the plugin.
9. **The output runs on a plain file server.** The pages also open from disk.
10. **Valid input is assumed.** This repository does not validate DITA.
