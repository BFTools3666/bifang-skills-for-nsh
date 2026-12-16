import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { collectArtifacts, packageTargets, ship, verifyArtifacts } from '../.agents/skills/bifang-package-nsh/release.mjs';
import { renderNshAdapterFiles } from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_adapter_files.mjs';
import { assertNshCargoRuntime, readNshCargoMetadata, NSH_OFFICIAL_GIT, NSH_STABLE_REVISION, NSH_STABLE_VERSION,
  NSH_HOST_DESKTOP_PLATFORMS, projectCargoView } from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';
import { inspectBackend, renderBackend } from '../.agents/skills/desktop-add-nsh-adapter/scripts/workspace.mjs';
import { prepareNshWorkspaceInputs } from '../.agents/skills/desktop-add-nsh-adapter/assets/runtime/nsh_workspace_inputs.mjs';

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
[workspace.metadata.bifang-harness]
project-id = "demo"
interfaces = ["nsh"]
nsh-targets = ["desktop"]
target-platforms = ["${target}"]
workspace-inputs = ["assets/settings.json"]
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
  assert.equal(job.buildOutputEnv, 'BIFANG_BUILD_OUTPUT');
  assert.deepEqual(job.cargo, { manifestPath: 'Cargo.toml', buildDirectory: '.' });
  assert.deepEqual(job.workspaceInputs, ['workspace.json', 'assets/settings.json']);
  assert.deepEqual(job.args.slice(1), [target, '--', 'package', '--target', target, '--app-version', '0.1.0', '--out', '{buildOutput}']);
  const manifest = path.join(root, 'Cargo.toml');
  const mobile = fs.readFileSync(manifest, 'utf8').replace('nsh-targets = ["desktop"]', 'nsh-targets = ["mobile","web"]')
    .replace('target-platforms = ["' + target + '"]', 'target-platforms = ["android","ios","web"]');
  fs.writeFileSync(manifest, mobile);
  const versionOutput = (command, args, { cwd }) => {
    assert.equal(command, 'nsh');
    assert.deepEqual(args, ['--version']);
    assert.equal(cwd, root);
    return { status: 0, stdout: `nsh ${NSH_STABLE_VERSION} (${NSH_STABLE_REVISION.slice(0, 7)})\n` };
  };
  const route = (target, options, run = versionOutput) => ship({
    root, target, version: '0.1.0', plan: { steps: [{ id: 'nsh.about' }] }, ...options,
  }, { run });
  for (const platform of ['android', 'web', ...(process.platform === 'darwin' ? ['ios', 'ios-simulator'] : [])]) {
    assert.deepEqual(route(platform).args.slice(1), ['--', 'package', '--target', platform, '--app-version', '0.1.0', '--out', '{buildOutput}']);
  }
  if (process.platform !== 'darwin') assert.throws(() => route('ios'), /macOS/u);
  assert.throws(() => route(target), /未启用/u);
  assert.throws(() => route('tui'), /不支持/u);
  write(root, 'package.json', JSON.stringify({ scripts: { 'package:android': 'node scripts/sign-apk.mjs' },
    devDependencies: { 'fixture-build-tool': '1.0.0' } }));
  assert.throws(() => route('android', {}, () => ({ status: 0, stdout: 'nsh 0.9.0 (24aaed6)\n' })),
    /NSH CLI and Cargo runtime revision do not match/u);
  const signed = route('android');
  assert.equal(signed.command, 'pnpm');
  assert.deepEqual(signed.args, ['run', 'package:android']);
  assert.deepEqual(signed.cargo, { manifestPath: 'Cargo.toml', buildDirectory: '.' });
  assert.equal(signed.buildOutputEnv, 'BIFANG_BUILD_OUTPUT');
  assert.equal(signed.notesInputs['en-US'], 'HARNESS_RELEASE_NOTES_EN_PATH');
  assert.deepEqual(signed.workspaceInputs, ['workspace.json', 'assets/settings.json']);
  assert.equal(signed.prepare, undefined);
  assert.deepEqual(route('android', { source: 'commit' }).prepare,
    { command: 'pnpm', args: ['install', '--frozen-lockfile'] });
  const stagedRoute = stage => route('android', { source: 'commit', stage });
  write(root, 'backend.ts', `function currentStage() {
  const stage = (globalThis as { process?: { env?: Record<string, string> } }).process?.env?.BIFANG_STAGE;
  if (stage) return stage;
  return 'dev';
}`);
  assert.equal(stagedRoute('dev').command, 'pnpm');
  assert.throws(() => stagedRoute('test'), /回退到 dev.*再构建 test/u);
  assert.throws(() => stagedRoute('release'), /回退到 dev.*再构建 release/u);
  write(root, 'backend.ts', 'function currentStage() { return Scaffold.backendStage(); }');
  assert.equal(stagedRoute('release').command, 'pnpm');
  fs.rmSync(path.join(workspace, 'workspace.json'));
  assert.throws(() => ship({ root, target, version: '0.1.0', plan: { steps: [] }, workspaceRoot: workspace }),
    /app \/ (macos|windows|linux).*源码 Workspace.*workspace\.json/u);
});

test('preserves committed root inputs in a filtered Workspace before a compile', t => {
  const temp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-inputs-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const sourceWorkspace = path.join(temp, 'source');
  const stagedWorkspace = path.join(temp, 'staged');
  fs.mkdirSync(path.join(sourceWorkspace, 'assets'), { recursive: true });
  const crate = path.join(stagedWorkspace, 'framework', 'shared_core');
  fs.mkdirSync(crate, { recursive: true });
  const workspaceBytes = Buffer.from('{\r\n  "repository": "monorepo"\r\n}\r\n');
  const workspacePath = path.join(sourceWorkspace, 'workspace.json');
  fs.writeFileSync(workspacePath, workspaceBytes);
  fs.writeFileSync(path.join(sourceWorkspace, 'assets', 'data'), Buffer.from([0, 245, 255]));
  const environment = { BIFANG_WORKSPACE_INPUTS: JSON.stringify(['workspace.json', 'assets/data']) };
  const inputs = { sourceWorkspace, stagedWorkspace, environment, member: 'app', target: 'macos' };
  prepareNshWorkspaceInputs(inputs);
  const compiledInput = path.resolve(crate, '../../workspace.json');
  assert.deepEqual(fs.readFileSync(compiledInput), workspaceBytes);
  assert.deepEqual(fs.readFileSync(path.join(stagedWorkspace, 'assets', 'data')), Buffer.from([0, 245, 255]));
  prepareNshWorkspaceInputs(inputs);
  fs.writeFileSync(compiledInput, '{}');
  assert.throws(() => prepareNshWorkspaceInputs(inputs), /暂存构建输入与源码不一致 workspace\.json/u);
  fs.unlinkSync(workspacePath);
  assert.throws(() => prepareNshWorkspaceInputs(inputs), /app \/ macos.*源码 Workspace.*workspace\.json/u);
  assert.throws(() => prepareNshWorkspaceInputs({ ...inputs, environment: { BIFANG_WORKSPACE_INPUTS: '["../workspace.json"]' } }),
    /BIFANG_WORKSPACE_INPUTS/u);
});

test('managed NSH checker reports the missing Workspace input before looking for Cargo', t => {
  const workspace = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-check-package-'));
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }));
  const cwd = path.join(workspace, 'app');
  const runtime = '.agents/skills/desktop-add-nsh-adapter/scripts/';
  fs.mkdirSync(path.join(cwd, runtime), { recursive: true });
  const generated = renderNshAdapterFiles({ projectId: 'app', nameZh: '示例', nameEn: 'Example', owner: 'Example Owner',
    nshTargets: ['web'], targetPlatforms: ['web'] }, '0.1.0');
  for (const [relative, content] of generated) {
    if (relative.startsWith(runtime)) fs.writeFileSync(path.join(cwd, relative), content);
  }
  fs.writeFileSync(path.join(cwd, runtime, 'cargo_device_config.mjs'),
    'export function prepareCargoBuild() { throw new Error("Cargo must not start"); }\n');
  const checker = path.join(cwd, runtime, 'check_nsh_toolchain.mjs');
  const result = spawnSync(process.execPath, [checker, '--', 'package', '--target', 'web'], {
    cwd, env: { ...process.env, BIFANG_WORKSPACE_INPUTS: '["workspace.json"]' }, encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /app \/ web.*源码 Workspace.*workspace\.json/u);
  assert.doesNotMatch(result.stderr, /Cargo\.toml/u);
});

test('selects target deliverables from only the supplied build output', t => {
  const parent = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-artifacts-'));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  const buildOutput = path.join(parent, 'out');
  fs.mkdirSync(buildOutput);
  const collect = target => collectArtifacts({ route: { target }, buildOutput });
  fs.writeFileSync(path.join(parent, 'prior.apk'), 'old');
  assert.throws(() => collect('android'), /未生成/u);
  for (const name of ['release.apk', 'release.aab', 'release.ipa', 'release.zip', 'release-setup.exe', 'release.tar.gz',
    'release.AppImage', 'release.deb', 'release.rpm', 'release.dmg', 'release.pkg', 'temporary.entitlements']) {
    fs.writeFileSync(path.join(buildOutput, name), 'build');
  }
  fs.mkdirSync(path.join(buildOutput, 'Demo.app'));
  fs.mkdirSync(path.join(buildOutput, 'site'));
  assert.throws(() => collect('web'), /未生成/u);
  fs.writeFileSync(path.join(buildOutput, 'site/index.html'), '<main>app</main>');
  for (const [target, files] of Object.entries({
    android: ['release.aab', 'release.apk'], ios: ['Demo.app', 'release.ipa'], 'ios-simulator': ['Demo.app'],
    macos: ['Demo.app', 'release.dmg', 'release.pkg', 'release.tar.gz', 'release.zip'],
    linux: ['release.AppImage', 'release.deb', 'release.rpm', 'release.tar.gz'],
    windows: ['release-setup.exe', 'release.zip'], web: ['site'],
  })) {
    assert.deepEqual(collect(target), files.map(file => path.join(buildOutput, file)));
  }
  fs.writeFileSync(path.join(buildOutput, 'index.html'), '<main>root site</main>');
  assert.deepEqual(collect('web'), [buildOutput]);
});

test('checks the final macOS bundle signature and records unchecked archives separately', () => {
  const app = path.resolve('archive/Demo.app');
  const dmg = path.resolve('archive/Demo.dmg');
  const calls = [];
  const run = (file, args) => {
    calls.push({ file, args });
    return { status: 0, stderr: 'Signature=adhoc\n' };
  };
  const specimen = { route: { target: 'macos' }, artifacts: [app, dmg] };
  const result = verifyArtifacts(specimen, { platform: 'darwin', run });
  assert.deepEqual(calls.map(call => call.args), [['--display', '--verbose=4', app], ['--verify', '--deep', '--strict', app]]);
  assert.deepEqual(result.signing, { status: 'unrecorded', artifacts: [
    { artifact: 'Demo.app', status: 'passed', kind: 'ad-hoc' }, { artifact: 'Demo.dmg', status: 'unrecorded' },
  ] });
  assert.throws(() => verifyArtifacts(specimen, { platform: 'darwin', run: (file, args) => args[0] === '--verify'
    ? { status: 1, stderr: 'invalid signature' } : run(file, args) }), /签名校验失败 Demo\.app.*invalid signature/u);
});

test('records an unsigned macOS app without blocking the archived artifact', () => {
  const app = path.resolve('archive/Demo.app');
  const result = verifyArtifacts({ route: { target: 'macos' }, artifacts: [app] }, {
    platform: 'darwin',
    run: (command, args) => {
      assert.equal(command, '/usr/bin/codesign');
      assert.deepEqual(args, ['--display', '--verbose=4', app]);
      return { status: 1, stderr: `${app}: code object is not signed at all` };
    },
  });
  assert.deepEqual(result.signing, { status: 'unsigned', artifacts: [
    { artifact: 'Demo.app', status: 'unsigned', kind: 'unsigned' },
  ] });
});

test('a linker signature alone protects the executable but does not sign the macOS bundle', t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'bifang-nsh-linker-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const app = path.join(temp, 'Example.app');
  const specimen = { route: { target: 'macos' }, artifacts: [app] };
  const details = 'CodeDirectory v=20400 flags=0x20002(adhoc,linker-signed) hashes=48+0\n' +
    'Signature=adhoc\nInfo.plist=not bound\nSealed Resources=none\n';
  const verify = (description, intact) => verifyArtifacts(specimen, {
    platform: 'darwin',
    run: (_, args) => {
      if (args[0] === '--display') return { status: 0, stderr: description };
      if (intact && args.includes('--ignore-resources')) return { status: 0 };
      return { status: 1, stderr: 'invalid signature' };
    },
  });
  assert.equal(verify(details, true).signing.status, 'unsigned');
  assert.throws(() => verify(details, false), /invalid signature/u);
  assert.throws(() => verify(details.replace('Resources=none', 'Resources version=2'), true), /invalid signature/u);
  fs.mkdirSync(path.join(app, 'Contents', '_CodeSignature'), { recursive: true });
  assert.throws(() => verify(details, true), /invalid signature/u);
});

test('records the Cargo working directory for managed and custom nested package commands', t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-nested-package-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const member = path.join(root, 'demo_nsh');
  fs.mkdirSync(path.join(member, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'Cargo.toml'), `[workspace]
members = ["demo_nsh"]
resolver = "3"
[workspace.metadata.bifang-harness]
project-id = "demo"
interfaces = ["nsh"]
nsh-targets = ["web"]
target-platforms = ["web"]
`);
  fs.writeFileSync(path.join(member, 'Cargo.toml'), `[package]
name = "demo_nsh"
version = "0.1.0"
edition = "2024"
[dependencies]
nsh-core = { version = "=${NSH_STABLE_VERSION}", git = "${NSH_OFFICIAL_GIT}", rev = "${NSH_STABLE_REVISION}" }
`);
  fs.writeFileSync(path.join(member, 'src', 'lib.rs'), '');
  const checker = '.harness/bifang/skills/desktop-add-nsh-adapter/assets/runtime/check_nsh_toolchain.mjs';
  fs.mkdirSync(path.dirname(path.join(root, checker)), { recursive: true });
  fs.writeFileSync(path.join(root, checker), '');
  const route = () => ship({ root, target: 'web', version: '0.1.0', plan: { steps: [] }, source: 'commit', stage: 'release' });
  assert.deepEqual(route().cargo, { manifestPath: 'demo_nsh/Cargo.toml', buildDirectory: 'demo_nsh' });
  assert.equal(route().workspaceInputs, undefined);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ scripts: { 'package:web': 'node package.mjs' } }));
  assert.deepEqual(route().cargo, { manifestPath: 'demo_nsh/Cargo.toml', buildDirectory: '.' });
});

test('maps NSH package targets from configured mobile, desktop, Web and TUI platforms', t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-package-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const configure = (targets, platforms) => fs.writeFileSync(path.join(root, 'Cargo.toml'),
    '[workspace]\nhello = "world"\n[workspace.metadata.bifang-harness] # project selection\n' +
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

test('a member of the Workspace root Cargo workspace reads its own metadata table and members', t => {
  const workspace = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-nsh-unified-'));
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }));
  const root = path.join(workspace, 'ops_nsh');
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(workspace, 'Cargo.toml'), '[workspace]\nmembers = []\n' +
    '[workspace.metadata.bifang-harness.projects.other_nsh]\nnsh-targets = ["tui"]\ntarget-platforms = ["linux"]\n' +
    '[workspace.metadata.bifang-harness.projects.ops_nsh]\nnsh-targets = ["desktop"]\ntarget-platforms = ["macos"]\n');
  assert.deepEqual(packageTargets({ root }), ['macos']);

  const packages = [['ops', root], ['other', path.join(workspace, 'other_nsh')]].map(([id, directory]) =>
    ({ id: id + '#0.1.0', name: id + '_nsh', manifest_path: path.join(directory, id + '_nsh', 'Cargo.toml') }));
  const facts = { 'project-id': 'ops', interfaces: ['nsh'] };
  const view = projectCargoView(root, { workspace_root: workspace, packages, workspace_members: packages.map(pkg => pkg.id),
    metadata: { 'bifang-harness': { projects: { ops_nsh: facts } } } });
  assert.equal(view.workspace_root, root);
  assert.equal(view.cargo_workspace_root, workspace);
  assert.deepEqual(view.workspace_members, ['ops#0.1.0']);
  assert.equal(view.metadata['bifang-harness'], facts);
});
