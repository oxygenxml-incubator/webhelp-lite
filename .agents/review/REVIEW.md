# Code review checklist

Run this checklist on every change. Then run the guide for each kind of file
that the change touches. Rate each finding with [`severity.md`](severity.md).

| Files in the change | Also run |
|---|---|
| `*.xsl`, `build*.xml` | [`review-xslt.md`](review-xslt.md) |
| `*.jsx`, a React component or hook | [`review-react.md`](review-react.md) |
| A module in the render bundle, `scripts/build-bundles.mjs` | [`review-render-bundle.md`](review-render-bundle.md) |
| `plugins/core/src/ports.jsx`, the topic tree, a hook | [`review-ports.md`](review-ports.md) |

## Checklist

1. **Constitution.** The change breaks no rule of
   [`docs/CONSTITUTION.md`](../../docs/CONSTITUTION.md). Name the rule when it
   does.
2. **Layer direction.** A plugin imports only the plugins below it:
   `core` ← `elements` ← `webhelp`, and `core` ← `templates`. No plugin imports `templates`.
   A plugin imports another plugin through its `exports`
   only.
3. **Host ports.** A host changes the render through a host port only. No code
   has a special case for one host.
4. **No planning concept.** No module names a slot, a planned node, a key
   resolver, or a glossary loader. No module reads `@keyref`, `@conref`, or
   `@conkeyref`.
5. **Tests in the same change.** Each behavior change has a test. A bug fix has
   a test that fails before the fix.
6. **Docs in sync.** The change updates the concept page, the row of
   `docs/concepts/index.md`, and the architecture document that describe the
   code.
7. **Modules.** One module holds one subject. A change that splits one
   subject into many small files or folders, with glue code between them, is a
   finding. There is no file size limit and no folder size limit.
8. **Types.** No `any`, no new `unknown`, no `@ts-ignore`. JSDoc on every
   exported symbol.
9. **STE prose.** Comments, documents, and the commit message use Simplified
   Technical English ([`writing-style.md`](../guides/writing-style.md)).
