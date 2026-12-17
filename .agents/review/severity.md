# Severity of a review finding

| Severity | Meaning | What happens |
|---|---|---|
| **Blocking** | The change breaks a rule of the constitution, a guard, a test, or the output for a reader. | The change is not merged until the finding is fixed. |
| **Should fix** | The change works, but it adds technical debt, a missing test, or a document that is out of date. | Fix it in the same change, or write a `t-*.md` plan and link it in the review. |
| **Optional** | A name, a style point, or a small simplification. | The author decides. |

Rules:

- A security finding is always **Blocking**.
- A visible difference from the `html5` output is **Blocking**, unless an ADR
  accepts it.
- Do not rate a finding higher to get a change. Do not rate it lower to merge
  a change.
