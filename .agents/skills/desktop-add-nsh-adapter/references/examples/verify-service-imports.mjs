import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkDeclared, checkLoaded } from './service-imports.mjs';

test('service dependencies in an isolated member', async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'service-imports-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = (name, text) => {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    return pathToFileURL(path).href;
  };
  const base = pathToFileURL(root + '/').href;
  const allowed = url => ['services/', 'contracts/', 'pure/'].some(dir => url.startsWith(base + dir));
  // The fixture grammar uses one literal specifier per line and one explicit alias.
  // Use the actual project parser and resolver for other syntax or configuration.
  function dependencies(url) {
    const source = readFileSync(fileURLToPath(url), 'utf8');
    const matches = source.matchAll(/(?:from\s+|import\s*(?:\(\s*)?)'([^']+)'/g);
    return Array.from(matches, ([, name]) => new URL(name.replace(/^@host\//, '../native/'), url).href);
  }
  file('contracts/port.mts', 'export type Port = () => number');
  const good = file('services/good.mts',
    "import type { Port } from '../contracts/port.mts'\nexport const read = (port: Port) => port()");
  checkDeclared([good], dependencies, allowed);
  await checkLoaded([good], allowed);
  assert.throws(() => checkDeclared([], dependencies, allowed), /empty service set/);
  await assert.rejects(checkLoaded([], allowed), /empty service set/);

  for (const [name, source, target] of [
    ['type', "import type { View } from '../ui/view.mts'", /ui\/view/],
    ['export', "export { bind } from '../native/bind.mts'", /native\/bind/],
    ['lazy', "export const load = () => import('../store/state.mts')", /store\/state/],
    ['alias', "import { bind } from '@host/bind.mts'", /native\/bind/],
  ]) {
    const entry = file('services/' + name + '.mts', source);
    assert.throws(() => checkDeclared([entry], dependencies, allowed), target);
  }

  const nested = file('services/nested.mts', "import '../pure/one.mts'");
  file('pure/one.mts', "import './two.mts'");
  file('pure/two.mts', "import '../native/bind.mts'");
  file('native/bind.mts', 'export const bind = true');
  assert.throws(() => checkDeclared([nested], dependencies, allowed), /nested.*one.*two.*native\/bind/);
  // The previous failing check must release its hook, even for delayed imports.
  const later = file('services/later.mts', "export const load = () => import('../native/bind.mts')");
  await assert.rejects(checkLoaded([later, nested], allowed), /nested.*one.*two.*native\/bind/);
  assert.equal((await (await import(later)).load()).bind, true);
});
