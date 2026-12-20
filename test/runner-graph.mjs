import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertNshWorkspacePin, isNshRuntimeDependency, NSH_STABLE_VERSION, NSH_STABLE_REVISION,
} from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

function publishedRevision(pkg) {
  const info = path.join(path.dirname(pkg.manifest_path), '.cargo_vcs_info.json');
  return JSON.parse(fs.readFileSync(info, 'utf8')).git.sha1;
}

// Only clean, generated fixtures have this no-patch contract. Never apply it to user workspaces.
export function checkRunnerGraph({ manifest, packages, duplicates }, root, revisionOf = publishedRevision) {
  if (root) assertNshWorkspacePin(manifest);
  assert.doesNotMatch(manifest, /^\s*\[\s*patch(?:\s*\.|\s*\])/mu);
  assert.doesNotMatch(duplicates, /^nsh-core v/mu);
  const runtime = packages.filter(isNshRuntimeDependency);
  assert.equal(runtime.filter(pkg => pkg.name === 'nsh-core').length, 1, 'expected a single nsh-core');
  return runtime.map(pkg => {
    const { name, version, source } = pkg;
    assert.equal(version, NSH_STABLE_VERSION, name + ' release');
    assert.equal(source, 'registry+https://github.com/rust-lang/crates.io-index', name + ' source');
    const revision = revisionOf(pkg);
    assert.equal(revision, NSH_STABLE_REVISION, name + ' revision');
    return { name, version, source, revision };
  });
}
