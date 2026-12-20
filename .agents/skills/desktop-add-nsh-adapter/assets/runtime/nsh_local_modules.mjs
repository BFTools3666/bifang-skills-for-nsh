/** Managed NSH Mixed applications keep all local Rust modules in the root Cargo workspace. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { assertWorkspaceDependencies } from '../../../bifang-rust-core/scripts/workspace-dependencies.mjs';
import {
  assertNshCargoRuntime, assertNshWorkspacePin, isNshRuntimeDependency, readNshCargoMetadata, readNshMixedConfig,
} from './nsh_runtime_policy.mjs';

const read = file => fs.readFileSync(file, 'utf8');
const stat = file => fs.lstatSync(file, { throwIfNoEntry: false });
const localPath = /^(?:\.\/)?ext\/[A-Za-z0-9][A-Za-z0-9_-]*\/?$/u;
const locked = file => stat(file) ? JSON.parse(read(file)).packages : [];
const official = name => isNshRuntimeDependency({ name });

function options(args) {
  const { values } = parseArgs({ args, options: {
    path: { type: 'string' }, init: { type: 'boolean' },
    'dev-dependency': { type: 'string', multiple: true, default: [] },
  } });
  const dev = [...new Set(values['dev-dependency'])];
  if (!localPath.test(values.path) || dev.length && !values.init ||
      dev.some(key => !/^[a-zA-Z0-9_-]+$/u.test(key) || key === 'nsh-core')) {
    throw new Error('用法：npm run nsh:add -- --path ext/<crate> [--init [--dev-dependency <crate>]]');
  }
  return { relative: 'ext/' + path.basename(values.path), init: values.init, dev };
}

function newCrate(name, core, dev) {
  const cargo = ['[package]', 'name = ' + JSON.stringify(name), 'version = "0.1.0"', 'edition.workspace = true',
    'rust-version.workspace = true', 'publish = false', '', '[dependencies]', 'nsh-core.workspace = true',
    core + '.workspace = true'];
  if (dev.length) cargo.push('', '[dev-dependencies]', ...dev.map(key => key + '.workspace = true'));
  return {
    'Cargo.toml': cargo.join('\n') + '\n',
    'src/lib.rs': '//! Native module boundary.\nuse nsh_core::prelude::*;\n\n#[native_module(' +
      JSON.stringify(name) + ')]\nfn native(_registry: &mut Registry) {}\n',
  };
}

function checkFile(file) {
  const entry = stat(file);
  if (entry && (!entry.isFile() || entry.nlink !== 1)) throw new Error('需要普通独立文件：' + file);
  return entry ? read(file) : null;
}

// The official CLI writes the application manifest, configuration and lock. Undo those writes too if Cargo rejects the result.
function transaction(lock, files, action) {
  fs.mkdirSync(lock);
  const before = new Map();
  const created = [];
  try {
    for (const file of files) before.set(file, checkFile(file));
    return action((dir, sources) => {
      for (const folder of [path.dirname(dir), dir, path.join(dir, 'src')]) {
        if (stat(folder)?.isDirectory()) continue;
        fs.mkdirSync(folder);
        created.push(folder);
      }
      for (const [relative, text] of Object.entries(sources)) {
        const file = path.join(dir, relative);
        fs.writeFileSync(file, text, { flag: 'wx' });
        before.set(file, null);
      }
    });
  } catch (error) {
    for (const [file, original] of before) {
      if (checkFile(file) === original) continue;
      if (original === null) fs.unlinkSync(file);
      else fs.writeFileSync(file, original);
    }
    for (const dir of created.reverse()) if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
    throw error;
  } finally {
    fs.rmdirSync(lock);
  }
}

function register({ member, lockFile, request, env, tools, create, core, run }) {
  const { relative, init, dev } = request;
  const dir = tools.ordinaryPath(member, relative);
  const file = tools.ordinaryPath(dir, 'Cargo.toml');
  const config = readNshMixedConfig(member);
  const exists = stat(dir);
  if (init && !exists) create(dir, newCrate(path.basename(dir), core, dev));
  const manifest = checkFile(file);
  if (!manifest) throw new Error('未找到本地 Rust NSHM：' + file + '。新建模块时加 --init');
  const pkg = tools.cargoTables(manifest).find(s => s.header === 'package');
  const name = pkg?.entries.find(x => x.key === 'name')?.value;
  if (typeof name !== 'string' || !/^[A-Za-z0-9_-]+$/u.test(name) || official(name)) {
    throw new Error('本地 NSHM 名称无效或与官方运行时冲突：' + name);
  }
  const previous = config.dependencies?.[name];
  if (init && exists && (!previous || !dev.every(key => manifest.includes('\n' + key + '.workspace = true\n')))) {
    throw new Error('--init 不覆盖已有模块，接入现有 crate 请仅使用 --path');
  }
  if (previous !== undefined) {
    if (typeof previous?.path !== 'string' || path.resolve(member, previous.path) !== dir) {
      throw new Error('nsh.json 已登记了不同来源：' + name);
    }
    if (locked(lockFile).some(pkg => pkg.name === name && pkg.module && pkg.path === previous.path)) return;
  }
  const result = run('nsh', ['add', '--path', relative], {
    cwd: member, env: { ...env, NSH_PREBUILD: '0' }, encoding: 'utf8', timeout: 60_000, windowsHide: true,
  });
  if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr?.trim() ?? 'nsh add 失败');
  const dep = readNshMixedConfig(member).dependencies?.[name];
  if (!dep?.path || path.resolve(member, dep.path) !== dir ||
      !locked(lockFile).some(pkg => pkg.name === name && pkg.module && pkg.path === dep.path)) {
    throw new Error('nsh add 未生成匹配的 Rust NSHM 配置和锁：' + name);
  }
}

/** Shell out only for explicit add. A managed check also reconciles an earlier official local add. */
export async function syncLocalModules({ workspace, project, member, core, args, env, run = spawnSync }) {
  const request = args && options(args);
  const load = file => import(pathToFileURL(path.join(workspace, '.harness', file)));
  const { ordinaryPath } = await load('lifecycle-io.mjs');
  const tools = { ...await load('workspace-cargo.mjs'), ordinaryPath };
  const rootFile = ordinaryPath(workspace, 'Cargo.toml');
  const hostFile = ordinaryPath(workspace, path.relative(workspace, path.join(member, 'Cargo.toml')));
  const configFile = ordinaryPath(member, 'nsh.json');
  const lockFile = ordinaryPath(member, 'nsh.lock');
  const lock = ordinaryPath(workspace, '.harness/workspace-add.lock');
  transaction(lock, [rootFile, hostFile, configFile, lockFile], create => {
    if (request) register({ member, lockFile, request, env, tools, create, core, run });
    const config = readNshMixedConfig(member);
    const packages = locked(lockFile);
    let rootText = read(rootFile);
    let memberText = read(hostFile);
    const manifests = [];
    const selected = [];
    for (const [name, dep] of Object.entries(config.dependencies ?? {})) {
      if (!localPath.test(dep?.path)) continue;
      const crate = ordinaryPath(member, dep.path);
      const file = ordinaryPath(crate, 'Cargo.toml');
      if (!stat(file)) continue;
      if (official(name) || !packages.some(pkg => pkg.name === name && pkg.module && pkg.path === dep.path)) {
        throw new Error('请先核对本地 NSHM 来源、模块及 nsh.lock：' + name);
      }
      const crateText = checkFile(file);
      const registry = tools.workspaceRegistry(rootText);
      const additions = new Map();
      for (const { header, entries } of tools.cargoTables(crateText)) {
        if (!/^(?:dev-|build-)?dependencies$/u.test(header)) continue;
        for (const { key } of entries) {
          if (registry.has(key) || !official(key)) continue;
          const { git, rev, version } = registry.get('nsh-core');
          additions.set(key, { version, git, rev });
        }
      }
      const plan = tools.planLocalCargoDependency({ root: workspace, member, crate, rootText, memberText, crateText, additions });
      if (plan.name !== name) throw new Error('本地 NSHM 包名与 nsh.json 不符：' + name);
      rootText = plan.rootText;
      memberText = plan.memberText;
      manifests.push({ file, text: crateText });
      selected.push({ name, file });
    }
    if (!selected.length) return;
    assertNshWorkspacePin(rootText);
    assertWorkspaceDependencies([...manifests, { file: hostFile, text: memberText }]);
    if (rootText !== read(rootFile)) fs.writeFileSync(rootFile, rootText);
    if (memberText !== read(hostFile)) fs.writeFileSync(hostFile, memberText);
    const metadata = readNshCargoMetadata(project, { environment: env });
    const app = assertNshCargoRuntime(project, metadata);
    for (const { name, file } of selected) {
      if (!metadata.packages.some(p => p.name === name && p.manifest_path === file && metadata.workspace_members.includes(p.id)) ||
          !app.dependencies.some(d => d.name === name && d.path === path.dirname(file) && !d.kind && !d.target)) {
        throw new Error('Cargo 未正确解析本地 NSHM：' + name);
      }
    }
    if (request) console.log('NSHM 工作区登记已核验：' + selected.map(p => p.name).join(', '));
  });
}
