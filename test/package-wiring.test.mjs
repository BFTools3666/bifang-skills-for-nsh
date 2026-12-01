import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { packageTargets, ship } from '../.agents/skills/bifang-package-nsh/release.mjs';
import { assertNshCargoRuntime, readNshCargoMetadata, NSH_OFFICIAL_GIT, NSH_STABLE_REVISION, NSH_STABLE_VERSION,
  NSH_HOST_DESKTOP_PLATFORMS } from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';
import { inspectBackend, renderBackend } from '../.agents/skills/desktop-add-nsh-adapter/scripts/workspace.mjs';

test('flat NSH app uses its external workspace core, root backend files and centralized ship entry', t => {
  const workspace = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-flat-'));
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }));
  const root = path.join(workspace, 'app');
  const core = path.join(workspace, 'framework/demo_core');
  const target = NSH_HOST_DESKTOP_PLATFORMS[process.platform];
  function write(directory, file, data) {
    const dest = path.join(directory, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }
  write(root, 'Cargo.toml', `[package]
name = "demo_nsh"
version = "0.1.0"
[workspace]
members = [".", "../framework/demo_core"]
[workspace.metadata.agent-first-harness]
project-id = "demo"
interfaces = ["nsh"]
nsh-targets = ["desktop"]
target-platforms = ["${target}"]
[dependencies]
demo_core = { path = "../framework/demo_core" }
nsh-core = { version = "=${NSH_STABLE_VERSION}", git = "${NSH_OFFICIAL_GIT}", rev = "${NSH_STABLE_REVISION}" }
`);
  write(root, 'src/lib.rs', '');
  write(core, 'Cargo.toml', '[package]\nname = "demo_core"\nversion = "0.1.0"\nworkspace = "../../app"\n');
  write(core, 'src/lib.rs', '');
  const member = assertNshCargoRuntime(root, readNshCargoMetadata(root));
  assert.equal(member.manifest_path, path.join(root, 'Cargo.toml'));
  write(root, 'nsh.json', '{}');
  const baseUrls = { dev: 'http://localhost:8080' };
  write(root, 'backend.config.json', JSON.stringify(baseUrls));
  assert.deepEqual(inspectBackend({ root }).sources, { dev: 'backend.config.json' });
  assert.deepEqual(renderBackend({ root, baseUrls }).map(file => file.path), ['backend.config.json', 'nsh.json']);
  const checker = '.harness/projects/app_id/bifang/skills/desktop-add-nsh-adapter/assets/runtime/check_nsh_toolchain.mjs';
  write(workspace, checker, '');
  write(workspace, 'workspace.json', JSON.stringify({ repository: 'monorepo', projects: [{ directory: 'app', id: 'app_id' }] }));
  const job = ship({ root, target, version: '0.1.0', plan: { steps: [] } });
  assert.equal(path.resolve(job.cwd, job.args[0]), path.join(workspace, checker));
  assert.equal(job.output, path.join(workspace, 'release/app_id', 'nsh-0.1.0-' + target));
});

test('maps NSH package targets from configured mobile, desktop, Web and TUI platforms', t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-package-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const configure = (targets, platforms) => fs.writeFileSync(path.join(root, 'Cargo.toml'),
    '[workspace]\nhello = "world"\n[workspace.metadata.agent-first-harness] # project selection\n' +
    `nsh-targets = ${targets}\n` +
    `target-platforms = ${platforms}\n[workspace.dependencies]\n`);

  configure('["mobile"]', '["android"]');
  assert.deepEqual(packageTargets({ root }), ['android']);

  configure('["mobile", "desktop", "web"]', '[\n  \'ios\',\n  "windows", # selected\n  "web",\n]');
  assert.deepEqual(packageTargets({ root }), ['ios', 'ios-simulator', 'windows', 'web']);

  configure('["tui"]', '["linux"]');
  assert.deepEqual(packageTargets({ root }), ['tui']);

  configure('["desktop", "mobile"]', '["macos"]');
  assert.throws(() => packageTargets({ root }), /target-platforms mismatch/u);
});
