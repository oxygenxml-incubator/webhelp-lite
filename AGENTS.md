# webhelp-lite

`webhelp-lite` publishes DITA content as static WebHelp pages with React. Its
DITA-OT transtype, also named `webhelp-lite`, runs the render in the DITA-OT JVM.

## Read these documents in this order

1. [`docs/architecture/README.md`](docs/architecture/README.md): the pipeline
   and the customizations. It links one page for each step and for each
   customization.
2. [`docs/concepts/index.md`](docs/concepts/index.md): the names. Use only these names.
3. [`docs/CONSTITUTION.md`](docs/CONSTITUTION.md): the rules that reject a change.
4. [`docs/architecture/code-organization.md`](docs/architecture/code-organization.md):
   the packages and the dependency direction.
5. [`.agents/guides/coding-instructions.md`](.agents/guides/coding-instructions.md): read it before any code change.
6. The guide or the skill for the task. The tables below name them.

## Guides (`.agents/guides/`)

| Guide | Run it when |
|---|---|
| [`coding-instructions.md`](.agents/guides/coding-instructions.md) | Every coding task. |
| [`writing-style.md`](.agents/guides/writing-style.md) | You write project prose. |
| [`rca.md`](.agents/guides/rca.md) | You fix a defect. |
| [`plans-writing-styleguide.md`](.agents/guides/plans-writing-styleguide.md) | You write a plan in `docs/plans/`. |
| [`dita-ot-setup.md`](.agents/guides/dita-ot-setup.md) | You need a DITA-OT run. |
| [`graaljs.md`](.agents/guides/graaljs.md) | A change reaches the render bundle that GraalJS runs. |
| [`fix-render-bug.md`](.agents/guides/fix-render-bug.md) | A page shows wrong content, or fails to hydrate. |
| [`change-a-host-port.md`](.agents/guides/change-a-host-port.md) | You add or change a host port. |
| [`dita-spec-compliance.md`](.agents/guides/dita-spec-compliance.md) | You decide the output of one DITA element. |
| [`release.md`](.agents/guides/release.md) | The owner asks for a release. |

## Skills (`.agents/skills/`)

| Skill | Use it when |
|---|---|
| `pre-commit-checks` | Before each commit. |
| `thermo-nuclear-code-quality-review` | Before each commit: a strict review of the branch diff. |
| `code-simplification` | Before each commit that changes code. |
| `clean-code` | You write production code. |
| `show-me` | You write a pull request description or a final response. |
| `agent-browser` | You drive a browser. |
| `visual-qa` | You take screenshots of WebHelp pages and judge the layout. |
| `exploratory-testing` | You test the WebHelp output with screenshots only. |
| `add-element-component` | You add or change the component of one DITA element. |

## Customization skills (`skills/`)

The skills in [`skills/`](skills/README.md) change the output of
`webhelp-lite` with a DITA-OT plugin: the theme, the chrome of the pages, an
element component, or a page from scratch. Use
them when a task changes the output for one publication. They are also the user documentation of the
customization API.

## Code review (`.agents/review/`)

Run [`.agents/review/REVIEW.md`](.agents/review/REVIEW.md) on every change. It
names the other review guides and [`severity.md`](.agents/review/severity.md).

## Plans (`docs/plans/`)

- A file name that starts with `p-` is an idea plan.
- A file name that starts with `i-` is an implementation plan.
- A file name that starts with `t-` is a technical debt plan.
- When you complete a plan, delete its file.

## Writing rule

Write all project prose in ASD-STE100 Simplified Technical English: plans,
architecture documents, concept pages, RCA, commit messages, pull request
descriptions, and agent responses. Use active voice. Write short sentences with
one idea each. Use only the names in [`docs/concepts/index.md`](docs/concepts/index.md).
Do not use metaphors. [`writing-style.md`](.agents/guides/writing-style.md) has the
rules and examples.

## Pre-commit order

1. Run the quality review (`thermo-nuclear-code-quality-review`).
2. Run the simplification pass (`code-simplification`).
3. Run the pre-commit checks (`pre-commit-checks`).

## Response gates

A response is not valid when it does not have these sections:

- **RCA**, for a bug fix. Follow [`rca.md`](.agents/guides/rca.md) section by section.
- **Technical debt**, for a change to code or tests. List each new debt item
  with its `t-*.md` plan, or state that the change adds no debt.
- **Simplification**, for a change to code or tests. List the simplifications
  that you applied and the ones that you rejected.
- **Concepts sync**, when a change adds or changes a concept. Update the concept
  page, its row in `docs/concepts/index.md`, and the architecture document in
  the same change, or state why no update is necessary.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs the workspace. |
| `npm test` | Runs the unit, port, and architecture tests. |
| `npm run quality` | Runs ESLint, the JSDoc type check, and the duplication check. |
