import fs from 'node:fs';
import path from 'node:path';
import { addNshAdapter } from './add_nsh_adapter.mjs';
import { validNshIdentity } from './nsh_identity.mjs';
import { optionsFromPlan } from './nsh_selection.mjs';
import { NSH_TARGETS, assertNshCargoRuntime, readNshCargoMetadata, readNshMixedConfig } from './nsh_runtime_policy.mjs';

const managedRuntime = '.harness/bifang/skills/desktop-add-nsh-adapter/assets/runtime';
const serverModes = new Set(['none', 'existing', 'create']);
const stageOptions = {
  dev: 'devBaseUrl',
  test: 'testBaseUrl',
  beta: 'betaBaseUrl',
  release: 'releaseBaseUrl',
};
const backendOptionKeys = new Set(['serverMode', ...Object.values(stageOptions)]);
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseBackendUrl(input, key, requireHttps) {
  if (input === undefined || input === '') return null;
  const url = typeof input === 'string' && !/[\s\u0000-\u001f\u007f"'?#*\\]/u.test(input) && /^https?:\/\//iu.test(input)
    ? URL.parse(input) : null;
  const host = url?.hostname.replace(/\.+$/u, '');
  if (!url || url.username || url.password || !/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])$/u.test(host) || url.port === '0') {
    throw new Error('NSH ' + key + ' 应为无凭据和查询参数的 HTTP(S) 地址');
  }
  if (requireHttps && url.protocol !== 'https:' && !loopbackHosts.has(host)) {
    throw new Error('NSH ' + key + ' 的远端地址须使用 HTTPS');
  }
  const scheme = url.protocol.slice(0, -1);
  return {
    href: url.href.replace(/\/+$/u, ''),
    grant: {
      host,
      schemes: [scheme],
      port: Number(url.port || (scheme === 'https' ? 443 : 80)),
      pathPrefix: url.pathname.replace(/\/+$/u, '') || '/',
    },
  };
}

export function validateBackendOptions({ options = {}, plan }) {
  const { serverMode = 'none' } = options;
  if (!serverModes.has(serverMode)) throw new Error('NSH serverMode 请选择 none、existing 或 create');
  if (serverMode === 'none') {
    for (const key of Object.values(stageOptions)) {
      if (options[key] !== undefined && options[key] !== '') {
        throw new Error('NSH 暂不接入时无需填写 ' + key);
      }
    }
    return { serverMode };
  }
  if (serverMode === 'create' && !plan?.steps.some(step => step.workspaceRole === 'backend' || step.id === 'go-server.adapter')) {
    throw new Error('NSH 接入本次创建的 Go 后端时需要同时选择 go-server.adapter');
  }
  const baseUrls = {};
  const httpGrants = [];
  const seenGrants = new Set();
  for (const [stage, key] of Object.entries(stageOptions)) {
    const raw = options[key] === undefined && stage === 'dev' && serverMode === 'create'
      ? 'http://127.0.0.1:8080'
      : options[key];
    const parsed = parseBackendUrl(raw, key, stage === 'beta' || stage === 'release');
    if (!parsed) continue;
    baseUrls[stage] = parsed.href;
    const grantKey = JSON.stringify(parsed.grant);
    if (!seenGrants.has(grantKey)) {
      seenGrants.add(grantKey);
      httpGrants.push(parsed.grant);
    }
  }
  if (!baseUrls.dev) {
    throw new Error('NSH 接入后端需要填写 devBaseUrl');
  }
  return {
    serverMode,
    baseUrls,
    devBaseUrl: baseUrls.dev,
    httpGrant: httpGrants[0],
    httpGrants,
  };
}

export function validateOptions({ options = {}, plan, identity }) {
  const { projectId, nameZh, nameEn, owner, targetPlatforms } = identity;
  for (const [field, value] of [['projectId', projectId], ['nameZh', nameZh], ['nameEn', nameEn], ['owner', owner]]) {
    if (!validNshIdentity(field, value)) throw new Error('NSH 身份字段无效：' + field);
  }
  const backend = validateBackendOptions({ options, plan, identity });
  const adapterOptions = Object.fromEntries(Object.entries(options).filter(([key]) => !backendOptionKeys.has(key)));
  for (const key of Object.keys(adapterOptions)) {
    if (!['sidebarMode', 'logo', 'brandSupportRoot'].includes(key)) throw new Error('未知 NSH 初始化参数：' + key);
  }
  const input = optionsFromPlan({ projectId, nameZh, nameEn, owner, targetPlatforms, ...adapterOptions }, plan);
  return { backend, input };
}

export function initialize({ root, identity, options, plan, identityResources = {} }) {
  const { backend, input } = validateOptions({ options, plan, identity });
  const { serverMode } = backend;
  if (input.logo && identityResources.logo) throw new Error('NSH Logo 同时来自旧适配器选项和 Harness');
  if (input.brandSupportRoot && identityResources.brandSupportRoot) {
    throw new Error('NSH 品牌资料同时来自旧适配器选项和 Harness');
  }
  if (input.profile?.about_page === 'enabled' || input.profile?.sponsor_page === 'enabled') {
    input.brandSupportRoot ??= identityResources.brandSupportRoot;
  }
  const result = addNshAdapter(root, input, { managedRuntime, approvedLogo: identityResources.logo, backend });
  return { member: identity.projectId + '_nsh', targets: result.nshTargets, corePreserved: result.corePreserved, serverMode };
}

export function check({ root, plan }) {
  const metadata = readNshCargoMetadata(root);
  const member = assertNshCargoRuntime(root, metadata);
  const facts = metadata.metadata['agent-first-harness'];
  const active = new Set(plan.steps.map(step => step.id));
  const selected = NSH_TARGETS.filter(target => active.has('nsh.' + target));
  if (selected.join() !== NSH_TARGETS.filter(target => facts['nsh-targets'].includes(target)).join()) {
    throw new Error('选择与现有 NSH 子目标不同，工程层不得迁移目标');
  }
  const directory = path.dirname(member.manifest_path);
  const config = readNshMixedConfig(directory);
  const desktop = selected.includes('desktop');
  const mapped = [
    ['nsh.single-instance', config.singleInstance === true],
    ['nsh.deep-link', (config.schemes ?? []).includes('app-' + facts['project-id'].replaceAll('_', '-'))],
    ['nsh.tray', config.application?.quitMode === 'explicit'],
    ['nsh.about', fs.existsSync(path.join(directory, 'about.tsx'))],
    ['nsh.sponsor', fs.existsSync(path.join(directory, 'sponsor.tsx'))],
  ];
  for (const [option, configured] of mapped) {
    if (configured !== active.has(option)) throw new Error('选择与现有 NSH 设置不同：' + option);
  }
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
  return { status: 'structure-verified', member: member.name, targets: selected, platforms: facts['target-platforms'],
    ...(development.length ? { workspace: { technologies: ['NSH', 'Rust', 'TSX'], development } } : {}),
    unit: { cwd: '.', command: 'cargo', args: ['test', '-p', facts['project-id'] + '_core', '--lib'], reporter: 'cargo' },
  };
}
