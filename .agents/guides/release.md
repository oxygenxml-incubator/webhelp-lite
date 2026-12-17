# Release a version

**Do this when:** the owner of the repository asks for a release.

A release publishes the four packages to npm, and attaches the DITA-OT plugin
zip to a GitHub release. Each of these steps is public and you cannot undo it.
Do a step only when the owner asks for it.

## 1. What the release needs

| Item | Owner of the item |
|---|---|
| The `@oxygenxml` scope on npm, and a granular npm token that can publish under it with no two-factor prompt, in the repository secret `NPM_TOKEN` | The owner of the repository |
| Write access to the repository, to push the tag | The owner of the repository |

## 2. Prepare the version

1. Choose the version `<version>`, for example `0.2.0`.
2. Write `<version>` in these places:
   - the `version` of `plugins/{core,elements,templates,webhelp}/package.json`;
   - each `@oxygenxml/webhelp-lite*` dependency of these files;
   - the `<version>` of the module in `plugins/webhelp/dita-ot/java/pom.xml`.
3. Run `npm install`, so `package-lock.json` has the new version.
4. Run the checks of the `pre-commit-checks` skill, and
   `npm run build:plugin`.
5. Run `node scripts/check-release-version.mjs --tag v<version>`. It stops when one of
   the files of step 2 has another version.
6. Commit, and merge the change into `main`.

## 3. Run the release

Push the tag from the commit on `main`:

```sh
git tag v<version>
git push origin v<version>
```

The tag starts `.github/workflows/release.yml`. The workflow:

1. runs `npm run quality`, `npm test`, `npm run build:plugin` with the JUnit
   tests, and `npm run test:graal`;
2. runs `scripts/check-release-version.mjs`, which checks the version;
3. makes the GitHub release `v<version>` with the plugin zip;
4. copies `LICENSE` and `NOTICE` into each package, and publishes the packages
   in the order `core`, `elements`, `templates`, `webhelp`.

npm can hold a version for approval even after `npm publish`. While it waits,
npm shows the version `0.0.0-stage`. A maintainer of the package approves the
version on npmjs.com. The version `0.1.1` waited between one and five minutes.

When a step fails, the steps after it do not run. A failure in step 4 can
leave some packages published. Fix the cause and publish the other packages
with `npm publish --workspace plugins/<name>`. npm does not accept the same
version two times.

To run a failed publish job again, first delete the GitHub release
`v<version>` and keep the tag. Step 3 fails when the release exists.

## 4. Check the release

On a computer with DITA-OT 4.2 or later and Java 17 or later, and with no
Node.js, follow the quick start of [`README.md`](../../README.md#quick-start).
Open `out/index.html` and one topic page in a browser. The browser console
must show no error.
