import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { tryPatches } from '../.agents/skills/bifang-package-nsh/try-patches.mjs';

test('trial runs against the committed tree without touching staged or uncommitted changes', async t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'nsh-trial-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '--quiet');
  const file = path.join(cwd, 'a.txt');
  fs.writeFileSync(file, 'one\n');
  git('add', 'a.txt');
  git('-c', 'user.name=test', '-c', 'user.email=test@example.test', '-c', 'commit.gpgSign=false',
    'commit', '-qm', 'fixture');
  const revision = git('rev-parse', 'HEAD');
  fs.writeFileSync(file, 'three\n');
  git('add', 'a.txt');
  const expected = git('write-tree');
  fs.writeFileSync(file, 'local\n');
  const patch = (from, to) => Buffer.from('--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-' + from + '\n+' + to + '\n');
  const a = patch('one', 'two'), b = patch('two', 'three');
  assert.equal(tryPatches(cwd, revision, [a, b]), expected);
  assert.throws(() => tryPatches(cwd, revision, [a, a]));
  assert.throws(() => tryPatches(cwd, revision, [b, a]));
  assert.throws(() => tryPatches(cwd, '0'.repeat(40), [a]), /提交/);
  // Load the adapter against this neutral fixture's policy instead of downloading the framework.
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'nsh-package-test-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const hook = path.join(scratch, 'nsh-package/try-patches.mjs');
  fs.mkdirSync(path.dirname(hook));
  fs.copyFileSync(new URL('../.agents/skills/bifang-package-nsh/try-patches.mjs', import.meta.url), hook);
  const policy = path.join(scratch, 'desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs');
  fs.mkdirSync(path.dirname(policy), { recursive: true });
  fs.writeFileSync(policy, 'export const NSH_STABLE_VERSION="1", NSH_STABLE_REVISION="' + revision +
    '", NSH_TARGET_PLATFORMS={desktop:[],mobile:[],web:["web"]};');
  const { withPatchedNsh } = await import(pathToFileURL(hook));
  const hash = data => createHash('sha256').update(data).digest('hex');
  const plan = { target: 'web', version: '1', sourceRevision: revision, manifestSha256: hash('fixture'),
    patches: [a, b].map((bytes, i) => ({ id: 'p' + i, component: 'demo', sha256: hash(bytes) })) };
  for (const [i, data] of [a, b].entries()) fs.writeFileSync(path.join(scratch, i + '.patch'), data);
  const env = { BIFANG_PATCH_PLAN: path.join(scratch, 'plan.json'), BIFANG_PATCH_MANIFEST: path.join(scratch, 'fixture'),
    BIFANG_PATCH_RECEIPT: path.join(scratch, 'receipt.json') };
  fs.writeFileSync(env.BIFANG_PATCH_PLAN, JSON.stringify(plan));
  fs.writeFileSync(env.BIFANG_PATCH_MANIFEST, 'fixture');
  let staged;
  await assert.rejects(withPatchedNsh(cwd, async dir => { staged = dir; throw new Error('failed build'); }, env),
    /failed build/u);
  assert.ok(!fs.existsSync(staged) && !fs.existsSync(env.BIFANG_PATCH_RECEIPT));
  await withPatchedNsh(cwd, async (dir, target, tree) => {
    staged = dir;
    assert.equal(tree, expected);
    assert.equal(target, 'web');
    assert.equal(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8'), 'three\n');
    assert.ok(!fs.existsSync(env.BIFANG_PATCH_RECEIPT));
  }, env);
  assert.deepEqual(JSON.parse(fs.readFileSync(env.BIFANG_PATCH_RECEIPT, 'utf8')), plan);
  assert.ok(!fs.existsSync(staged));
  fs.appendFileSync(path.join(scratch, '0.patch'), 'unexpected');
  await assert.rejects(withPatchedNsh(cwd, () => assert.fail(), env), /摘要/u);
  assert.equal(git('write-tree'), expected);
  assert.equal(fs.readFileSync(file, 'utf8'), 'local\n');
});
