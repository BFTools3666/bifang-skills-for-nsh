import assert from 'node:assert/strict';
import test from 'node:test';
import { checkRunnerGraph } from './runner-graph.mjs';
import {
  NSH_STABLE_VERSION, NSH_STABLE_REVISION,
} from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

const core = { name: 'nsh-core', version: NSH_STABLE_VERSION, source: 'registry+https://github.com/rust-lang/crates.io-index' };
const graph = { manifest: '[workspace]\n', packages: [core, { name: 'nsh-local', source: null }], duplicates: '' };
const check = (change, sha = NSH_STABLE_REVISION) => checkRunnerGraph({ ...graph, ...change }, false, () => sha);

test('runner release identity includes transitive crates and the packaged source revision', () => {
  assert.deepEqual(check({}).map(pkg => pkg.name), ['nsh-core']);
  for (const extra of [{ source: null }, { source: 'git+https://example.invalid/checkout' }, { version: '0.0.0' }]) {
    assert.throws(() => check({ packages: [core, { ...core, name: 'nsh-engine', ...extra }] }), /nsh-engine/u);
  }
  assert.throws(() => check({}, 'unexpected'), /revision/u);
  assert.throws(() => check({ packages: [] }), /single nsh-core/u);
  assert.throws(() => check({ packages: [core, core] }), /single nsh-core/u);
  assert.throws(() => check({ duplicates: 'nsh-core v0.0.1\n' }), /nsh-core/u);
});

test('neither generated runner can silently return to blanket source patches', () => {
  for (const section of ['[patch.crates-io]', '[patch."https://example.invalid/nsh.git"]']) {
    assert.throws(() => check({ manifest: graph.manifest + section }), /patch/u);
  }
});
