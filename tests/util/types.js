/**
 * Contracts the test infrastructure under `tests/util/` and the architecture
 * guards under `tests/architecture/` share.
 *
 * The guards read the workspace on disk: every `plugins/*` manifest, and where
 * each package sits. Naming that here keeps one definition of the registry the
 * guards pass around, instead of one restated shape per guard.
 */

/**
 * One target of a package manifest's `exports` map: the module path, or a
 * conditional-exports record that names one path per condition.
 *
 * @typedef {string | Record<string, string>} ExportsEntry
 */

/**
 * The parts of a workspace package's `package.json` the guards read.
 *
 * The file comes from outside the type system, so every member is optional
 * except `name`, which `buildWorkspacePackageRegistry` keys the registry by.
 *
 * @typedef {object} PackageManifest
 * @property {string} name Package name, for example `@oxygenxml/webhelp-lite-core`.
 * @property {string} [version] Declared version.
 * @property {boolean} [private] Whether npm refuses to publish the package.
 * @property {boolean} [sideEffects] Whether importing a module of the package has an effect.
 * @property {Record<string, ExportsEntry>} [exports] Subpath to module file, including `*` wildcard keys.
 * @property {Record<string, string>} [dependencies] Declared runtime dependencies.
 * @property {Record<string, string>} [peerDependencies] Dependencies the host installs.
 * @property {Record<string, string>} [devDependencies] Dependencies only the package's own checks need.
 * @property {Record<string, string>} [scripts] npm scripts.
 */

/**
 * Where one workspace package sits and what its manifest declares.
 *
 * @typedef {object} WorkspacePackage
 * @property {string} dir Absolute directory of the package.
 * @property {PackageManifest} manifest Parsed `package.json`.
 */

/**
 * Every workspace package, keyed by package name.
 *
 * @typedef {Map<string, WorkspacePackage>} WorkspacePackageRegistry
 */

export {};
