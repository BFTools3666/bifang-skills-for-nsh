import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { packageTargets } from '../.agents/skills/bifang-package-nsh/release.mjs';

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
