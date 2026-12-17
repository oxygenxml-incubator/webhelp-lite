---
name: clean-code
description: Used to clean the contract between subfolders or packages
---

# Clean code

## Cleaning a folder's contract
Read `docs/architecture/code-organization.md` before you start. It states
where code goes and the module rules. Read `.agents/guides/coding-instructions.md`
for the coding standard, and `docs/CONSTITUTION.md` for the principles that
reject a change.

## The rule

Each folder exposes one entry module (`index.js`). Siblings import that module
only. The entry module exposes **classes only**, of five kinds:


| Kind            | What it is                                               |
| --------------- | -------------------------------------------------------- |
| Service         | Holds collaborators, answers calls. `new X(dep).do(...)` |
| Aggregate       | Owns a consistency boundary and the queries over it      |
| Value object    | Immutable, compared by value, named for a domain concept |
| Port            | An abstract dependency a caller implements or supplies   |
| Namespace class | Frozen, all-static, groups pure functions under one name |


Four things are defects on a contract, and each has one correct fix:


| Defect                                    | Fix                                                            |
| ----------------------------------------- | -------------------------------------------------------------- |
| Free function                             | Move it onto the class that owns the concept, as a static      |
| Loose data constant                       | Same — `ProjectCatalog.CONFIG_PATH`, not `PROJECT_CONFIG_PATH` |
| Option-bag parameter (`{a, b}` or `= {}`) | Positional parameters, or a named value class                  |
| Duck-typed callable dependency            | A named port class with named methods                          |
| Structural typedef crossing the boundary  | A value class the producing folder owns                        |


A namespace class whose static side is part of its contract must be frozen with
`Object.freeze(X);` directly below the class.


## Process

Clean first the API **between** sibling folders of a package: the surface each folder exposes to the others. 

Work **leaf-first**. Start with folders that depend on nothing, finish with the
ones everything depends on. A leaf's contract change is cheap; the same change
after its callers are cleaned is a second edit of every call site.

## The uncle bob review

Run a review subagent playing an extremely harsh critic. The work is not done until it returns `VERDICT: AAA`.

### What makes the loop work

**Give it the claims and tell it not to trust them.** From round two onward, list
what was fixed since the last round and instruct the reviewer to verify each
claim against the code rather than the summary. This is where the loop earns its
cost: it catches the difference between what an agent reported and what it did.

**Require a single-line verdict.** `VERDICT: AAA` or `VERDICT: NOT AAA` as the
last line, nothing else. Without it, reviews end in a paragraph that can be read
either way.

**Tell it what is already proven.** Once contract purity is certified, say so and
redirect the next round at something else. Otherwise every round re-checks the
easy invariant and misses the new work.

**Ask it to certify, not only to find.** Say plainly: do not invent findings to
look thorough; if something is genuinely good, say so briefly. A reviewer that
believes it must produce findings will produce noise, and noise costs a round.

### Prompt template

```
You are "uncle bob", an extremely harsh code-quality reviewer. This is round N.
Rounds 1..N-1 ended NOT AAA. Verify honestly, then either find what is still
wrong or certify.

Working directory: <path>. Everything is staged. Review with
  git diff main --stat
  git diff main -- <paths>

Read first: AGENTS.md, docs/CONSTITUTION.md,
docs/architecture/code-organization.md, .agents/guides/coding-instructions.md.

Goal of the change: <one paragraph>.

## What was done since round N-1 — verify each claim yourself, do not take it at
## face value
<list every fix, named precisely>

## Verified state (do not re-run unless you doubt it)
<test counts, quality numbers>

## Focus
1. Did each fix land, and did any introduce a behaviour change or lose coverage?
2. Anything still on a contract that is not a service, aggregate, value object,
   port or namespace class.
3. Docs that contradict code.
4. Dead code, speculative generality, comments that restate the code.

Be specific: file, line, what is wrong, what you would do instead. Do not invent
findings to look thorough. Rank blocking vs non-blocking.

End your report with exactly one line: `VERDICT: AAA` or `VERDICT: NOT AAA`.
```

## Using subagents

Delegate a folder's cleanup. Do **not** delegate correctness judgement.

**Give every agent explicit verification commands and require the output pasted
back.** "Run the tests" produces a claim. "Run X and paste the tail" produces
evidence you can check.

**Partition files.** Name the files another agent owns and forbid them. Two
agents editing one file will clobber each other; it happened, and the recovery
cost more than the parallelism saved.

**Verify anything that touches a value.** A subagent introduced a real defect in
this workflow: a rename that re-rendered a parsed value instead of returning the
original string, which silently changed 80 of 619 values because the grammar
separated tokens with two spaces. Renames look safe and are not. Ask: does this
still return the identical bytes for every input?

**Do the risky work yourself.** Correctness fixes, anything touching a parser or
a serializer, and any judgement about whether a trade is worth making.

## Definition of done

- The guard passes with **no allow-list**, and you have watched it fail on a
mutation of every rule it enforces, in the final merged state.
- Uncle bob returns `VERDICT: AAA`.
- The thermo-nuclear review and the simplification pass have both run **after**
that certification.
- `npm run quality`: 0 ESLint findings, **0 JSDoc type errors, 0 weak types**,
0 copied code.
- `npm test` passes.
- Closure-budget and metric deltas are stated as measured, with the reason for
each one you chose to accept.
- Debt that you do not pay has a `t-*.md` plan. Whatever remains unpaid is inventoried mechanically, so the
plan's "done when" is not a claim the inventory cannot support.


## AI Slop 

Avoid at all costs AI Slop such as:
- comments should focus on relation to DITA spec and surprising things (obvious things should not be restated in comments). Avoid references to discussions held outside the code or to code previous state. Keep comments laser focused and short.
- test theatre - avoid change detector tests, avoid excessive mocking, prefer tests that compare against an objective target (e.g. the `html5` output of DITA-OT)
- Avoid overly defensive coding - like checking that each param is actually an object, not null, etc.
- The project is not released, backward compat is not important