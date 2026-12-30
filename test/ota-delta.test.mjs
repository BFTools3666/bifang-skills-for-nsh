import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { NSH_STABLE_VERSION } from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');

test('NSH signs compressed packages and binds a same-version patch to both identities', t => {
  const version = spawnSync('nsh', ['--version'], { encoding: 'utf8' });
  if (version.error?.code === 'ENOENT') return t.skip('NSH CLI is not installed');
  assert.equal(version.stdout.trim().split(' ')[1], NSH_STABLE_VERSION);
  const cwd = mkdtempSync(join(tmpdir(), 'nsh-delta-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const cli = (...args) => execFileSync('nsh', args, { cwd, encoding: 'utf8', timeout: 30000, stdio: 'pipe' });
  const read = file => readFileSync(join(cwd, file));
  const write = (file, data) => writeFileSync(join(cwd, file), data);
  const id = 'org.example.probe';
  for (const key of ['root', 'release', 'manifest']) cli('keygen', key);
  cli('certify', '--root', 'root.secret', '--key', 'release.pub', '--apps', id,
    '--days', '1', '--out', 'release.cert');
  const pub = file => read(file + '.pub').toString().trim();
  const updater = { url: 'https://example.invalid/latest.json', publicKey: pub('manifest'), packages: { roots: [pub('root')] } };
  write('nsh.json', JSON.stringify({ id, name: 'Probe', version: '1.0.0', build: 1, updater }));
  // A deterministic shared payload makes the optional patch smaller than either full download.
  const text = Array.from({ length: 512 }, (_, i) => digest(String(i))).join('');
  const identities = new Map();
  for (const build of [2, 3]) {
    write('App.tsx', 'import { Text } from "nsh";\nexport default function App() { return <Text>' + text + build + '</Text>; }');
    const file = build + '.nshpkg';
    cli('publish', '.', '--offline', '--key', 'release.secret', '--cert', 'release.cert',
      '--build', String(build), '--out', file);
    const verified = cli('verify', file, '--root', 'root.pub');
    assert.ok(verified.includes('1.0.0 (build ' + build + ')'));
    const identity = /sha256 ([0-9a-f]{64})/u.exec(verified)?.[1];
    assert.ok(identity);
    identities.set(build, identity);
  }
  cli('update-manifest', '--entry', '.', '--package', '3.nshpkg', '--previous-package', '2.nshpkg',
    '--key', 'manifest.secret', '--out', '.');
  const { package: offer } = JSON.parse(read('latest.json'));
  assert.equal(offer.build, 3);
  assert.equal(offer.deltas.length, 1);
  const [patch] = offer.deltas;
  assert.equal(patch.from, offer.version);
  assert.equal(patch.base, identities.get(2));
  assert.equal(patch.result, identities.get(3));
  assert.notEqual(patch.base, patch.result);
  assert.notEqual(patch.result, offer.sha256);
  for (const entry of [offer, patch]) {
    const bytes = read(entry.url);
    assert.equal(bytes.length, entry.size);
    assert.equal(digest(bytes), entry.sha256);
  }
  const corrupt = read(offer.url);
  corrupt[corrupt.length - 1] ^= 1;
  write('bad.nshpkg', corrupt);
  assert.throws(() => cli('verify', 'bad.nshpkg', '--root', 'root.pub'), e => e.status > 0);
});
