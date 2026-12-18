/**
 * Helpers that drive a DITA-OT install from a script: copy the install, add a
 * plugin directory, and publish a map.
 *
 * A script works on a copy of the DITA-OT install, so it never changes the
 * install of the user.
 */

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, realpathSync, rmSync } from 'node:fs';
import path from 'node:path';

/**
 * Copy a DITA-OT install to a new directory.
 *
 * @param {string} ditaOtDir DITA-OT install directory.
 * @param {string} targetDir Directory of the copy. The function replaces it.
 * @returns {string} The directory of the copy.
 */
export function copyDitaOt(ditaOtDir, targetDir) {
  if (!existsSync(path.join(ditaOtDir, 'bin', 'dita'))) {
    throw new Error(`'${ditaOtDir}' is not a DITA-OT install: bin/dita is missing.`);
  }
  rmSync(targetDir, { recursive: true, force: true });
  // `cpSync` copies a symbolic link as a link. The setup guide links `dita-ot` to the install.
  cpSync(realpathSync(ditaOtDir), targetDir, { recursive: true });
  return targetDir;
}

/**
 * Copy a plugin directory into the `plugins/` directory of a DITA-OT install
 * and integrate the plugins again.
 *
 * @param {string} ditaOtDir DITA-OT install directory.
 * @param {string} pluginDir Plugin directory that holds `plugin.xml`.
 * @param {string} pluginId Plugin id, which is the name of the plugin directory.
 * @returns {void}
 */
export function addPlugin(ditaOtDir, pluginDir, pluginId) {
  const target = path.join(ditaOtDir, 'plugins', pluginId);
  rmSync(target, { recursive: true, force: true });
  cpSync(pluginDir, target, { recursive: true });
  runDita(ditaOtDir, ['install']);
}

/**
 * Publish a map with one transtype and keep the temporary directory.
 *
 * @param {string} ditaOtDir DITA-OT install directory.
 * @param {{ input: string, transtype: string, output: string, temp: string, args?: string[] }} job
 *   The map, the transtype, the output and temporary directories, and more
 *   arguments for the `dita` command.
 * @returns {void}
 */
export function publish(ditaOtDir, { input, transtype, output, temp, args = [] }) {
  rmSync(output, { recursive: true, force: true });
  rmSync(temp, { recursive: true, force: true });
  runDita(ditaOtDir, ['-i', input, '-f', transtype, '-o', output, '-t', temp, '--clean.temp=no', ...args]);
}

/**
 * Run the `dita` command of an install.
 *
 * @param {string} ditaOtDir DITA-OT install directory.
 * @param {string[]} args Command arguments.
 * @returns {void}
 */
export function runDita(ditaOtDir, args) {
  const stdio = /** @type {const} */ (['ignore', 'inherit', 'inherit']);
  if (process.platform !== 'win32') {
    execFileSync(path.join(ditaOtDir, 'bin', 'dita'), args, { stdio });
    return;
  }
  // Node runs a `.bat` file only through `cmd.exe`. Quote each argument, so a path with a space stays one argument.
  const command = [path.join(ditaOtDir, 'bin', 'dita.bat'), ...args].map((arg) => `"${arg}"`).join(' ');
  execFileSync('cmd.exe', ['/d', '/s', '/c', `"${command}"`], { stdio, windowsVerbatimArguments: true });
}
