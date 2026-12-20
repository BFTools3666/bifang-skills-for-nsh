import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NSH_CARGO_VERSION } from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

const read = file => fs.readFileSync(file, 'utf8');

export function exerciseConsumers({ root, app, ui, id, platform, run, managed, check, graphs, verify }) {
  const workspace = path.join(root, 'Cargo.toml');
  const member = path.join(ui, 'Cargo.toml');
  const lock = path.join(root, 'Cargo.lock');
  const rust = path.join(ui, 'src/lib.rs');
  const original = read(rust);
  const before = [workspace, member].map(read);
  run('raw-cold', app, 'nsh', ['check', id, '-v']);
  assert.deepEqual([workspace, member].map(read), before);
  const originalLock = read(lock);
  const probe = path.join(ui, 'ext/nsh-probe');
  const script = path.join(ui, 'Probe.test.tsx');
  managed('provider', 'add', '--path', 'ext/nsh-measure', '--init');
  managed('consumer', 'add', '--path', 'ext/nsh-probe', '--init', '--dependency', 'nsh-measure', '--host-dependency');

  fs.appendFileSync(path.join(ui, 'ext/nsh-measure/src/lib.rs'), `
/// Return the number of Unicode scalar values.
pub fn measure(text: &str) -> i32 {
    text.chars().count() as i32
}
`);
  fs.writeFileSync(path.join(probe, 'src/lib.rs'), `//! Test-only module used by TSX and a direct Rust consumer.
use nsh_core::prelude::*;

/// Measures the trimmed input.
#[module]
pub struct Probe;

#[module]
impl Probe {
    /// Return a value through a transitive dependency.
    pub fn size(text: String) -> i32 {
        nsh_measure::measure(text.trim())
    }
}

#[native_module("nsh-probe")]
fn native(registry: &mut Registry) {
    registry.module::<Probe>();
}
`);
  const binding = 'registry.module::<Scaffold>();';
  assert(original.includes(binding));
  fs.writeFileSync(rust, original.replace(binding, binding + '\n    registry.module::<Bridge>();') + `
/// Test-only direct Rust consumer.
#[module]
pub struct Bridge;

#[module]
impl Bridge {
    /// Use the same dependency as the TSX import.
    pub fn size(text: String) -> i32 {
        nsh_probe::Probe::size(text)
    }
}
`);
  // The signed package must actually require the module. Test files are not bundle inputs.
  const home = path.join(ui, 'App.shared.tsx');
  const screen = read(home);
  const title = '{props.title}</Text>';
  assert(screen.includes(title));
  const imports = 'import { Probe } from "nsh-probe";\nimport { Bridge } from "' + id.replace(/_nsh$/u, '') + '/native";\n';
  fs.writeFileSync(home, imports + screen.replace(title, title + `
      <Text>{"Probe " + Probe.size("  标题abc  ")}</Text>
      <Text>{"Bridge " + Bridge.size("  标题abc  ")}</Text>`));
  fs.writeFileSync(script, `import { expect, open, test } from "nsh/test";

test("TSX and Rust see the same transitive dependency", async () => {
  const app = await open(".");
  await app.waitFor("Probe 5");
  expect(app.texts()).toContain("Bridge 5");
});
`);
  const call = label => {
    check(label);
    assert.match(read(workspace), /^nsh-measure = /mu);
    run(label + '-cargo', root, 'cargo', ['check', '--workspace', '--locked']);
    run(label + '-tsx', app, 'pnpm', ['run', 'nsh:test', '--test', id + '/Probe.test.tsx']);
  };
  call('direct');
  managed('unregister', 'remove', 'nsh-measure');
  call('retained');
  managed('extend', 'update', 'nsh-probe', '--version', '0.2.0',
    '--dev-dependency', 'nsh-engine', '--dev-dependency', 'nsh-updater');
  for (const name of ['nsh-engine', 'nsh-updater']) {
    assert(read(workspace).includes(name + ' = { version = "' + NSH_CARGO_VERSION + '" }'));
  }
  const tests = path.join(probe, 'tests');
  fs.mkdirSync(tests);
  for (const name of ['ota.rs', 'ota-fixture.mjs']) {
    const template = name.endsWith('.mjs') ? name + '.txt' : name;
    fs.copyFileSync(path.join(import.meta.dirname, 'fixtures', template), path.join(tests, name));
  }
  check('extended');
  managed('bundle', 'build');
  run('ota', app, 'pnpm', ['run', 'test', '--rust-package', 'nsh-probe', '--rust-test', 'signed_ota_trial_and_recovery']);
  run('platform', app, 'pnpm', ['run', 'nsh:test', '--test', id + '/App.platform.test.tsx']);
  run('native', app, 'nsh', ['test', id + '/App.test.tsx', '--target', platform, '-v']);
  run('bridge', app, 'pnpm', ['run', 'nsh:test:' + platform, '--test', id + '/Probe.test.tsx']);
  graphs();
  verify();

  fs.unlinkSync(script);
  fs.writeFileSync(home, screen);
  fs.writeFileSync(rust, original);
  managed('remove', 'remove', 'nsh-probe');
  check('clean');
  assert.deepEqual([workspace, member].map(read), before);
  assert.equal(read(lock), originalLock);
  verify();
}
