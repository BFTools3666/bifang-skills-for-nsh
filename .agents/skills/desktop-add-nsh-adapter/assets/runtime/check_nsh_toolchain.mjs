/** 从下游根验证 Cargo 与 CLI，并用系统 Cargo 目录执行 NSH 开发入口。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { prepareCargoBuild } from './cargo_device_config.mjs';
import { findNshWorkspaceMember, prepareNshWorkspaceInputs } from './nsh_workspace_inputs.mjs';
import {
  assertNshCargoRuntime, assertNshCliVersion, assertNshDefaultCargoBuildTarget,
  assertNshNativeDevelopmentTarget, assertNshWorkspacePin, nshCargoEnvironment, nshIosEnvironment,
  nshCargoManifest, readNshCargoMetadata, readNshMixedConfig,
} from './nsh_runtime_policy.mjs';

try {
  const args = process.argv.slice(2);
  const separator = args.indexOf('--');
  const selectors = separator < 0 ? args : args.slice(0, separator);
  const command = separator < 0 ? null : args.slice(separator + 1);
  if (selectors.length > 1 || (command && !['build', 'check', 'run', 'test', 'package'].includes(command[0]))) {
    throw new Error('use [native target] -- <build|check|run|test|package> to run NSH');
  }
  const root = fs.realpathSync(process.cwd());
  if (command?.[0] === 'package') {
    const workspace = findNshWorkspaceMember(root);
    if (workspace || process.env.BIFANG_WORKSPACE_INPUTS !== undefined) {
      const targetIndex = command.indexOf('--target');
      prepareNshWorkspaceInputs({
        sourceWorkspace: workspace?.workspace ?? path.dirname(root),
        member: workspace?.member.id ?? path.basename(root),
        target: targetIndex > 0 ? command[targetIndex + 1] : selectors[0],
      });
    }
  }
  const manifest = nshCargoManifest(root).file;
  assertNshWorkspacePin(fs.readFileSync(manifest, 'utf8'));
  const cargoRoot = path.dirname(manifest);
  const cargo = prepareCargoBuild({ projectRoot: cargoRoot, manifestPath: manifest, buildDirectory: root });
  const metadata = readNshCargoMetadata(root, { environment: cargo.environment });
  const app = assertNshCargoRuntime(root, metadata);
  const member = path.dirname(app.manifest_path);
  const build = member === root ? cargo : prepareCargoBuild({
    projectRoot: cargoRoot, manifestPath: app.manifest_path, buildDirectory: member,
  });
  const env = nshCargoEnvironment(build.targetDirectory, build.environment);
  assertNshDefaultCargoBuildTarget(member, env);
  readNshMixedConfig(member);
  const [nativeTarget] = selectors;
  if (nativeTarget) assertNshNativeDevelopmentTarget(metadata.metadata['bifang-harness'], nativeTarget);
  if (!command && !process.env.CARGO_TARGET_DIR) {
    throw new Error('use this helper followed by -- and the NSH command to forward the configured system Cargo directory');
  }
  const result = spawnSync('nsh', ['--version'], {
    cwd: root, env, encoding: 'utf8', timeout: 10_000, windowsHide: true,
  });
  if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr.trim());
  assertNshCliVersion(result.stdout);
  if (command) {
    const cwd = command[0] === 'package' ? member : root;
    const execution = spawnSync('nsh', command, { cwd, env: nshIosEnvironment(command, env), stdio: 'inherit' });
    if (execution.error) throw execution.error;
    process.exitCode = execution.status ?? 1;
  }
} catch (error) {
  process.stderr.write(`NSH: ${error.message}\n`);
  process.exitCode = 1;
}
