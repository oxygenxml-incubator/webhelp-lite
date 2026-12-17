# Release a version

**Do this when:** the owner of the repository asks for a release.

A release publishes the four packages to npm, attaches the DITA-OT plugin zip
to a GitHub release, and adds the plugin to the DITA-OT plugin registry. Each
of these steps is public and you cannot undo it. Do a step only when the owner
asks for it.

## 1. What the release needs

| Item | Owner of the item |
|---|---|
| The `@oxygenxml` scope on npm, and an npm token that can publish under it, in the repository secret `NPM_TOKEN` | The owner of the repository |
| Write access to the repository, to push the tag | The owner of the repository |
| A GitHub account, to open a pull request on [`dita-ot/registry`](https://github.com/dita-ot/registry) | The owner of the repository |

## 2. Prepare the version

1. Choose the version `<version>`, for example `0.2.0`.
2. Write `<version>` in these places:
   - the `version` of `plugins/{core,elements,templates,webhelp}/package.json`;
   - each `@oxygenxml/webhelp-lite*` dependency of these files;
   - the `<version>` of the module in `plugins/webhelp/dita-ot/java/pom.xml`;
   - the address of the zip in the quick start of `README.md`.
3. Run `npm install`, so `package-lock.json` has the new version.
4. Run the checks of the `pre-commit-checks` skill, and
   `npm run build:plugin`.
5. Run `node scripts/release-files.mjs --tag v<version>`. It stops when one of
   the files of step 2, other than `README.md`, has another version.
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
2. runs `scripts/release-files.mjs`, which checks the version and writes the
   registry entry `dist/com.oxygenxml.webhelp.lite.json`;
3. makes the GitHub release `v<version>` with the plugin zip and the registry
   entry;
4. copies `LICENSE` and `NOTICE` into each package, and publishes the packages
   in the order `core`, `elements`, `templates`, `webhelp`.

When a step fails, the steps after it do not run. A failure in step 4 can
leave some packages published. Fix the cause and publish the other packages
with `npm publish --workspace plugins/<name>`. npm does not accept the same
version two times.

## 4. Add the plugin to the DITA-OT plugin registry

After the release, `dita install com.oxygenxml.webhelp.lite` can find the
plugin only when the registry has an entry for the version.

1. Download `com.oxygenxml.webhelp.lite.json` from the GitHub release.
2. In a fork of [`dita-ot/registry`](https://github.com/dita-ot/registry),
   open `com.oxygenxml.webhelp.lite.json`. For the first release, make the
   file with an empty array `[]`.
3. Add the downloaded entry as the last item of the array.
4. Open a pull request on `dita-ot/registry`.

The entry gives the address of the zip on the release and its SHA-256
checksum. Do not change the zip of a release after the registry has the
entry: `dita install` rejects a zip with another checksum.

## 5. Check the release

On a computer with DITA-OT 4.2 or later and Java 17 or later, and with no
Node.js, follow the quick start of [`README.md`](../../README.md#quick-start).
Open `out/index.html` and one topic page in a browser. The browser console
must show no error.
