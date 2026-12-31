import fs from 'node:fs';
import path from 'node:path';
import { addNshAdapter } from './add_nsh_adapter.mjs';
import { validNshIdentity } from './nsh_identity.mjs';
import { optionsFromPlan } from './nsh_selection.mjs';
import { NSH_TARGETS, assertNshCargoRuntime, nshDesktopOptions, readNshCargoMetadata, readNshMixedConfig } from './nsh_runtime_policy.mjs';

const managedRuntime = '.harness/bifang/skills/desktop-add-nsh-adapter/assets/runtime';
const stages = ['dev', 'test', 'beta', 'release'];
const appMarker = 'nsh.json';
const backendConfig = 'backend.config.json';
const backendModule = 'backend.ts';

/** NSH 网络权限按各阶段地址的 host、scheme、端口与路径前缀去重生成。 */
export function backendHttpGrants(baseUrls) {
  const grants = new Map();
  for (const stage of stages) {
    if (!baseUrls[stage]) continue;
    const url = new URL(baseUrls[stage]);
    const scheme = url.protocol.slice(0, -1);
    const grant = { host: url.hostname.replace(/\.+$/u, ''), schemes: [scheme],
      port: Number(url.port || (scheme === 'https' ? 443 : 80)), pathPrefix: url.pathname.replace(/\/+$/u, '') || '/' };
    grants.set(JSON.stringify(grant), grant);
  }
  return [...grants.values()];
}

export function validateOptions({ options = {}, backend, plan, identity }) {
  const { projectId, nameZh, nameEn, owner, targetPlatforms } = identity;
  for (const [field, value] of [['projectId', projectId], ['nameZh', nameZh], ['nameEn', nameEn], ['owner', owner]]) {
    if (!validNshIdentity(field, value)) throw new Error('NSH 身份字段无效：' + field);
  }
  for (const key of Object.keys(options)) {
    if (key !== 'sidebarMode') throw new Error('未知 NSH 初始化参数：' + key);
  }
  const input = optionsFromPlan({ projectId, nameZh, nameEn, owner, targetPlatforms, ...options }, plan);
  const wiring = backend.serverMode === 'none' ? { serverMode: 'none' }
    : { ...backend, httpGrants: backendHttpGrants(backend.baseUrls) };
  return { backend: wiring, input };
}

export function initialize({ root, identity, options, backend, plan, identityResources = {}, skillResource }) {
  const { backend: wiring, input } = validateOptions({ options, backend, plan, identity });
  if (input.profile?.about_page === 'enabled' || input.profile?.sponsor_page === 'enabled') {
    input.brandSupportRoot = identityResources.brandSupportRoot;
  }
  let gitignore;
  if (skillResource) {
    const file = new URL('assets/core-workspace/.gitignore', skillResource('rust.core', 'SKILL.md'));
    if (fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) gitignore = fs.readFileSync(file);
  }
  const result = addNshAdapter(root, input, {
    managedRuntime, approvedLogo: identityResources.logo, backend: wiring, gitignore,
  });
  return { member: identity.projectId + '_nsh', targets: result.nshTargets, corePreserved: result.corePreserved,
    serverMode: wiring.serverMode };
}

function nshApp(root) {
  if (fs.lstatSync(path.join(root, appMarker), { throwIfNoEntry: false })?.isFile()) return '.';
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.')).map(entry => entry.name).sort()
    .find(name => fs.lstatSync(path.join(root, name, appMarker), { throwIfNoEntry: false })?.isFile());
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** 读取成员已配置的各阶段服务地址，校验由 Harness 统一完成。 */
export function inspectBackend({ root }) {
  const app = nshApp(root);
  if (!app) return null;
  const config = path.join(root, app, backendConfig);
  const exists = fs.lstatSync(config, { throwIfNoEntry: false })?.isFile();
  const data = exists ? readJson(config) : null;
  const baseUrls = {};
  const sources = {};
  for (const stage of stages) {
    if (typeof data?.[stage] !== 'string' || !data[stage]) continue;
    baseUrls[stage] = data[stage];
    sources[stage] = path.posix.join(app, backendConfig);
  }
  return { connected: Boolean(exists), baseUrls, sources };
}

/** 按完整地址表生成 backend.config.json、backend.ts 与 nsh.json 网络权限。 */
export function renderBackend({ root, baseUrls }) {
  const app = nshApp(root);
  if (!app) throw new Error('NSH 成员缺少 ' + appMarker);
  const files = [{ path: path.posix.join(app, backendConfig), content: JSON.stringify(baseUrls, null, 2) + '\n' }];
  const moduleFile = path.join(root, app, backendModule);
  if (fs.lstatSync(moduleFile, { throwIfNoEntry: false })?.isFile()) {
    const pattern = /(export\s+const\s+backendBaseUrls\b[^=]*=\s*Object\.freeze\()([\s\S]*?)(\);)/u;
    const source = fs.readFileSync(moduleFile, 'utf8');
    if (!pattern.test(source)) throw new Error('NSH backend.ts 缺少 backendBaseUrls 接线点');
    files.push({ path: path.posix.join(app, backendModule),
      content: source.replace(pattern, (_, head, _body, tail) => head + JSON.stringify(baseUrls, null, 2) + tail) });
  }
  const previous = inspectBackend({ root })?.baseUrls ?? {};
  const previousKeys = new Set(backendHttpGrants(previous).map(grant => JSON.stringify(grant)));
  const config = JSON.parse(fs.readFileSync(path.join(root, app, appMarker), 'utf8'));
  const existingGrants = Array.isArray(config.capabilities?.network?.http) ? config.capabilities.network.http : [];
  const merged = new Map();
  for (const grant of existingGrants) {
    const key = JSON.stringify(grant);
    if (!previousKeys.has(key)) merged.set(key, grant);
  }
  for (const grant of backendHttpGrants(baseUrls)) {
    merged.set(JSON.stringify(grant), grant);
  }
  config.capabilities = { ...config.capabilities, network: { ...config.capabilities?.network, http: [...merged.values()] } };
  files.push({ path: path.posix.join(app, appMarker), content: JSON.stringify(config, null, 2) + '\n' });
  return files;
}

export async function check({ root, plan, skillResource }) {
  // 共用 Rust 能力核对 core 与成员依赖：成员只能引用 Workspace 登记的 crate。
  if (skillResource) (await import(skillResource('rust.core', 'scripts/workspace.mjs').href)).workspace(root);
  const metadata = readNshCargoMetadata(root);
  const member = assertNshCargoRuntime(root, metadata);
  const facts = metadata.metadata['bifang-harness'];
  const active = new Set(plan.steps.map(step => step.id));
  const selected = NSH_TARGETS.filter(target => active.has('nsh.' + target));
  if (selected.join() !== NSH_TARGETS.filter(target => facts['nsh-targets'].includes(target)).join()) {
    throw new Error('选择与现有 NSH 子目标不同，工程层不得迁移目标');
  }
  const directory = path.dirname(member.manifest_path);
  const config = readNshMixedConfig(directory);
  const desktop = selected.includes('desktop');
  const mapped = nshDesktopOptions(config, facts['project-id'], page => fs.existsSync(path.join(directory, page)));
  for (const [option, configured] of mapped) {
    if (configured !== active.has(option)) throw new Error('选择与现有 NSH 设置不同：' + option);
  }
  const hasCli = member.dependencies.some(dep => dep.name === 'clap');
  const hasMcp = member.dependencies.some(dep => dep.name === 'rmcp' && dep.features?.includes('transport-io'));
  if (hasCli !== active.has('nsh.cli')) throw new Error('选择与现有 NSH 设置不同：nsh.cli');
  if (hasMcp !== active.has('nsh.mcp')) throw new Error('选择与现有 NSH 设置不同：nsh.mcp');
  if (!desktop && (config.window || config.application || config.singleInstance || config.schemes?.length)) {
    throw new Error('NSH 非桌面项目有桌面生命周期配置');
  }
  const manifest = path.join(root, 'package.json');
  const scripts = fs.lstatSync(manifest, { throwIfNoEntry: false })?.isFile()
    ? JSON.parse(fs.readFileSync(manifest, 'utf8')).scripts : undefined;
  const entries = Object.entries(scripts ?? {}).filter(([name, value]) =>
    /^dev:[a-z][a-z0-9-]*$/u.test(name) && typeof value === 'string' && value.trim());
  const development = entries.map(([name]) => ({ id: 'nsh-' + name.slice(4), cwd: '.', command: 'pnpm', args: ['run', name] }));
  if (!development.length && typeof scripts?.dev === 'string' && scripts.dev.trim()) {
    development.push({ id: 'nsh', cwd: '.', command: 'pnpm', args: ['run', 'dev'] });
  }
  const core = metadata.packages.find(pkg => pkg.name === facts['project-id'] + '_core' &&
    metadata.workspace_members.includes(pkg.id));
  return { status: 'structure-verified', member: member.name, targets: selected, platforms: facts['target-platforms'],
    ...(core ? { rustCore: core.name } : {}),
    ...(development.length ? { workspace: { technologies: ['NSH', 'Rust', 'TSX'], development } } : {}),
    unit: { cwd: '.', command: 'cargo', args: ['test', '-p', core ? core.name : member.name, '--lib'], reporter: 'cargo' },
  };
}

export async function version(context) {
  return (await import(context.skillResource('rust.core', 'scripts/workspace.mjs').href)).version(context);
}

export async function renderVersion(context) {
  return (await import(context.skillResource('rust.core', 'scripts/workspace.mjs').href)).renderVersion(context);
}
