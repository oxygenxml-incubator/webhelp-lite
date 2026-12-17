---
name: pre-commit-checks
description: Run the pre-commit checks of webhelp-lite (install, quality, build, tests). Use before commits that touch code or tests.
---

# Pre-commit checks

## Pre-commit protocol order

Before a commit that changes code or tests, run these steps in order:

1. `.agents/skills/thermo-nuclear-code-quality-review/SKILL.md`: review the branch diff. Report a "Quality review" section.
2. `.agents/skills/code-simplification/SKILL.md`: simplify the branch diff. Report a "Simplification" section.
3. This skill: run the commands below on the final diff.

Run this skill last, so the checks see the simplified code. When only
documents changed (`docs/**`, `skills/**`, `*.md`, `.agents/**`), run
`npm test` only: it checks the links and the code samples.

## Run the checks

Run the commands in this order. Stop at the first failure, fix it, and run the
commands again from the start.

```bash
npm install
npm run quality
npm run build
npm test
npm run test:webhelp
npm run build:plugin
npm run test:graal
```

`npm run test:webhelp` opens Chromium with Playwright. When the browser of the
installed `playwright-core` is missing, give the path of another Chromium in
`CHROMIUM_PATH`, for example `CHROMIUM_PATH=/opt/pw-browsers/chromium`.
`npm run build:plugin` and `npm run test:graal` need Java 17 and Maven. When
they are missing, write `not run` and the reason in the summary.

## The quality stage

`npm run quality` fails on:

- one ESLint finding (`--max-warnings 0`);
- one JSDoc type error;
- one weak type: `any`, `*`, or `unknown`;
- one copied block (`jscpd`).

Fix a weak type by naming the type. Do not widen a type. Do not add an
`eslint-disable` comment with no reason.

## Output

Report a table with one row for each command:

```
## Pre-commit checks

| Command | Result |
|-------|--------|
| npm install | pass |
| npm run quality | pass |
| npm run build | pass |
| npm test | pass |
| npm run test:webhelp | pass |
| npm run test:graal | not run: no Java |
```
