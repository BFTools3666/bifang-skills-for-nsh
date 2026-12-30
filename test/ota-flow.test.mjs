import assert from 'node:assert/strict';
import test from 'node:test';
import { installChecked, updateFlow } from '../.agents/skills/bifang-nsh-app-update/references/examples/update-flow.mjs';

function fixture() {
  const state = { shell: 10, active: 15, minimum: 10, checks: 0, downloads: [], restarts: [] };
  state.offer = { build: 16, identity: 'A' };
  const bridge = {
    shellInfo: () => ({ build: state.shell }),
    runningPackage: () => state.active ? { build: state.active } : null,
    acceptsShell: shell => shell.build >= state.minimum,
    check() { state.checks++; return state.offer; },
    hasVerifiedStage: identity => identity === state.staged,
    downloadAndVerify(identity) {
      state.downloads.push(identity);
      state.staged = identity;
    },
    discardIfCurrent(identity) {
      if (identity !== state.staged) return false;
      state.staged = undefined;
      return true;
    },
    restartIfCurrent(identity) {
      if (identity !== state.staged) return false;
      state.restarts.push(identity);
      return true;
    },
  };
  return { state, bridge, flow: updateFlow(bridge) };
}

test('coalesce concurrent checks, reject a changed candidate and stage a confirmed identity once', async () => {
  const { flow, state } = fixture();
  await Promise.all([flow.check(), flow.check()]);
  assert.equal(state.checks, 1);
  state.offer = { build: 16, identity: 'B' };
  assert.equal((await flow.confirm('A')).status, 'changed');
  assert.deepEqual(state.downloads, []);
  const click = flow.confirm('B');
  assert.equal(flow.confirm('B'), click);
  assert.equal((await flow.confirm('A')).status, 'busy');
  assert.equal((await click).status, 'staged');
  assert.equal((await flow.confirm('B')).status, 'staged');
  assert.deepEqual(state.downloads, ['B']);
  assert.equal(state.active, 15);
});

test('a running package cannot satisfy a native requirement or lower the active build', async () => {
  const { flow, state } = fixture();
  state.minimum = 11;
  assert.equal((await flow.confirm('A')).status, 'needs-shell');
  assert.equal(state.checks, 0);
  state.shell = 11;
  state.offer = { build: 15, identity: 'C' };
  assert.equal((await flow.check()).status, 'none');
  state.active = null;
  assert.equal((await flow.check()).status, 'available');
  assert.deepEqual(state.downloads, []);
});

test('failed checks preserve staging, old restart and withdrawal cannot affect a replacement', async () => {
  const { flow, state } = fixture();
  state.staged = 'A';
  const gate = Promise.withResolvers();
  state.offer = gate.promise;
  const checking = flow.check();
  assert.equal((await flow.restart('A')).status, 'busy');
  gate.reject(new Error('offline'));
  await assert.rejects(checking, /offline/u);
  assert.equal(state.staged, 'A');
  state.offer = { build: 17, identity: 'B' };
  await flow.confirm('B');
  assert.equal(await flow.withdraw('A'), false);
  assert.equal(state.staged, 'B');
  assert.equal(await flow.restart('A'), false);
  assert.deepEqual(state.restarts, []);
  assert.equal(await flow.restart('B'), true);
  assert.deepEqual(state.restarts, ['B']);
  assert.equal(await flow.withdraw('B'), true);
  assert.equal(state.staged, undefined);
});

test('withdrawal during a download waits for staging and blocks queued restarts', async () => {
  const { flow, state, bridge } = fixture();
  const writing = Promise.withResolvers();
  const finish = Promise.withResolvers();
  bridge.downloadAndVerify = async identity => {
    writing.resolve();
    await finish.promise;
    state.staged = identity;
  };
  const staging = flow.confirm('A');
  await writing.promise;
  const withdrawn = flow.withdraw('A');
  assert.equal((await flow.restart('A')).status, 'busy');
  finish.resolve();
  await staging;
  assert.equal(await withdrawn, true);
  assert.equal(state.staged, undefined);
  assert.deepEqual(state.restarts, []);
});

test('extension activation handles rejected calls and resolved failures separately', async () => {
  const install = async id => {
    if (id === 'unavailable') throw new Error('not staged');
    if (id === 'broken') return { id, ok: false, error: new Error('activate failed') };
    return { id, ok: true };
  };
  await assert.rejects(installChecked({ install }, 'unavailable'), /not staged/u);
  await assert.rejects(installChecked({ install }, 'broken'), /activate failed/u);
  assert.equal((await installChecked({ install }, 'ready')).id, 'ready');
});
