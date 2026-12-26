import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  assertNshCargoRuntime, assertNshWorkspacePin, NSH_OFFICIAL_GIT, NSH_STABLE_REVISION,
  NSH_STABLE_VERSION, readNshWorkspaceDependencies,
} from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

const root = process.cwd();
const pin = `version = "=${NSH_STABLE_VERSION}"`;
const manifest = `[workspace.dependencies]\nnsh-core = { ${pin} }\n`;
const core = { name: 'nsh-core', source: 'registry+https://github.com/rust-lang/crates.io-index',
  req: '=' + NSH_STABLE_VERSION };
const local = { name: 'nsh-local-module', path: path.join(root, 'demo_nsh/ext/nsh-local-module'), source: null, req: '*' };

function check(dependency, nested = core) {
  const metadata = {
    workspace_root: root, workspace_members: ['app', 'ext'],
    metadata: { 'bifang-harness': { 'project-id': 'demo', interfaces: ['nsh'],
      'nsh-targets': ['desktop'], 'target-platforms': ['macos'] } },
    packages: [
      { name: 'demo_nsh', id: 'app', manifest_path: path.join(root, 'demo_nsh/Cargo.toml'), dependencies: [core, dependency] },
      { name: local.name, id: 'ext', manifest_path: path.join(local.path, 'Cargo.toml'), dependencies: [nested] },
    ],
  };
  return assertNshCargoRuntime(root, metadata);
}

test('nsh add local path and workspace alias are not runtime pins', () => {
  assert.equal(check(local).name, 'demo_nsh');
  assert.equal(check({ ...local, rename: 'probe' }).name, 'demo_nsh');
  const declarations = manifest + 'nsh-local-module = { path = "ext/nsh-local-module" }\n' +
    '[workspace.dependencies.probe]\npackage = "nsh-local-module"\npath = "ext/nsh-local-module"\n';
  assert.doesNotThrow(() => assertNshWorkspacePin(declarations));
  assert.deepEqual([...readNshWorkspaceDependencies(declarations).keys()], ['nsh-core']);
});

test('runtime crates stay pinned under aliases, path substitutions and local module dependencies', () => {
  assert.throws(() => check({ ...core, rename: 'nsh-updater' }), /仅支持官方/u);
  assert.throws(() => assertNshWorkspacePin(manifest + 'nsh-engine = { package = "nsh-core", ' + pin + ' }'), /仅支持官方/u);
  for (const name of ['nsh-core', 'nsh-base', 'nsh-engine', 'nsh-updater', 'nsh-platform-macos', 'nsh-extra']) {
    assert.doesNotThrow(() => check({ ...core, name, rename: 'alias' }));
    assert.throws(() => check({ ...local, name, rename: 'alias' }), /仅支持官方/u);
    assert.throws(() => check({ ...local, rename: name }), /仅支持官方/u);
    assert.throws(() => check(local, { ...core, name, source: core.source + '0' }), /仅支持官方/u);
    assert.throws(() => check(local, { ...core, name, req: '^0.0.1' }), /仅支持官方/u);
    assert.throws(() => assertNshWorkspacePin(manifest + `alias = { package = "${name}", path = "ext/local" }`), /仅支持官方/u);
    assert.throws(() => assertNshWorkspacePin(manifest + `[workspace.dependencies.alias]\npackage = "${name}"\nversion = "9"`), /仅支持官方/u);
  }
});

test('release runners reject broad requirements, Git checkouts and alternate sources even at the same version', () => {
  const git = 'git+' + NSH_OFFICIAL_GIT + '?rev=' + NSH_STABLE_REVISION;
  for (const invalid of [{ source: git }, { source: 'registry+https://mirror.invalid' },
    { req: '^' + NSH_STABLE_VERSION }, { path: '/some/checkout' }]) {
    assert.throws(() => check(local, { ...core, ...invalid }), /仅支持官方/u);
  }
  for (const source of ['git = "' + NSH_OFFICIAL_GIT + '", rev = "' + NSH_STABLE_REVISION + '"',
    'registry = "other"', 'path = "../nsh-core"']) {
    assert.throws(() => assertNshWorkspacePin(manifest.replace(pin, pin + ', ' + source)), /仅支持官方/u);
  }
});

test('workspace and config patches cannot silently replace registry runtime packages', () => {
  for (const patch of [
    '[patch.crates-io]\nnsh-core = { path = "../local" }',
    '[patch.crates-io.probe]\npackage = "nsh-base"\npath = "local"',
    '[patch."https://github.com/rust-lang/crates.io-index"]\nprobe = { package = "nsh-engine", path = "local" }',
    `[replace]\n"nsh-core:${NSH_STABLE_VERSION}" = { path = "local" }`,
    '[patch]\ncrates-io = { nsh-updater = { path = "local" } }',
  ]) assert.throws(() => assertNshWorkspacePin(manifest + patch), /仅支持官方/u);
  assert.doesNotThrow(() => assertNshWorkspacePin(manifest + '[patch.crates-io]\nordinary = { path = "ordinary" }'));
});

test('guides pin upstream links to the supported release', () => {
  const pack = path.resolve(import.meta.dirname, '..');
  const files = fs.readdirSync(path.join(pack, '.agents'), { recursive: true })
    .filter(file => file.endsWith('.md')).map(file => path.join(pack, '.agents', file));
  let links = 0;
  for (const file of [path.join(pack, 'README.md'), ...files]) {
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /https:\/\/nsh\.dev\/docs\//u, file);
    for (const [link, version] of text.matchAll(/longbridge\/nsh(?:\/(?:blob|releases\/tag)\/|@)v?([\w.-]+)/gu)) {
      assert.equal(version, NSH_STABLE_VERSION, file + ' ' + link);
      links++;
    }
  }
  assert.ok(links > 0);
  const runtime = fs.readFileSync(files.find(file => path.basename(file) === 'runtime-and-capabilities.md'), 'utf8');
  assert.ok(runtime.includes(`nsh ${NSH_STABLE_VERSION} (${NSH_STABLE_REVISION.slice(0, 7)})`));
  assert.ok(runtime.includes(NSH_STABLE_REVISION));
  assert.ok(runtime.includes(`nsh-core = { ${pin} }`));
});
