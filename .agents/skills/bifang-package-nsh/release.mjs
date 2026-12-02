import fs from 'node:fs';
import path from 'node:path';
import {
  readNshCargoMetadata, assertNshCargoRuntime, NSH_HOST_DESKTOP_PLATFORMS, NSH_TARGET_PLATFORMS,
  equalPath, keyPath, nshCargoManifest, statements, stringValue, validateNshPlatforms,
} from '../desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

export function packageTargets({ root }) {
  const { file, metadata } = nshCargoManifest(root);
  const values = new Map();
  let section;
  for (const statement of statements(fs.readFileSync(file, 'utf8'))) {
    if (statement.startsWith('[')) {
      section = keyPath(statement.slice(1, -1));
      continue;
    }
    if (!equalPath(section, metadata)) continue;
    const equals = statement.indexOf('=');
    if (equals < 0) continue;
    const key = keyPath(statement.slice(0, equals));
    if (key?.length !== 1 || !['nsh-targets', 'target-platforms'].includes(key[0])) continue;
    const value = statement.slice(equals + 1).trim();
    if (values.has(key[0]) || !value.startsWith('[') || !value.endsWith(']')) {
      throw new Error('Cargo ' + key[0] + ' 元数据重复或无效');
    }
    values.set(key[0], statements(value.slice(1, -1), ',').map(item => stringValue(item, key[0])));
  }
  const targets = values.get('nsh-targets');
  const platforms = values.get('target-platforms');
  validateNshPlatforms(targets, platforms);
  return selectedPackageTargets(targets, platforms);
}

function selectedPackageTargets(targets, platforms) {
  return targets.flatMap(target => {
    if (target === 'tui') return ['tui'];
    return NSH_TARGET_PLATFORMS[target].filter(platform => platforms.includes(platform))
      .flatMap(platform => platform === 'ios' ? ['ios', 'ios-simulator'] : [platform]);
  });
}

function installedChecker(root) {
  const checker = 'bifang/skills/desktop-add-nsh-adapter/assets/runtime/check_nsh_toolchain.mjs';
  const workspaceFile = path.join(root, '..', 'workspace.json');
  const workspace = fs.lstatSync(path.join(root, '..', '.harness', 'projects'), { throwIfNoEntry: false })?.isDirectory() &&
    fs.lstatSync(workspaceFile, { throwIfNoEntry: false })?.isFile()
    ? JSON.parse(fs.readFileSync(workspaceFile, 'utf8')) : null;
  const member = workspace?.repository === 'monorepo' && workspace.projects?.find(item => item.directory === path.basename(root));
  const central = member && /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/u.test(member.id) &&
    path.posix.join('..', '.harness', 'projects', member.id, checker);
  const installed = [
    ...(central ? [central] : []),
    '.harness/' + checker,
    '.agents/skills/desktop-add-nsh-adapter/scripts/check_nsh_toolchain.mjs',
  ].find(file => fs.lstatSync(path.join(root, file), { throwIfNoEntry: false })?.isFile());
  if (!installed) throw new Error('项目缺少 NSH 受管运行入口');
  return installed;
}

export function ship({ root, target, version, plan, stage }) {
  const meta = readNshCargoMetadata(root);
  const member = assertNshCargoRuntime(root, meta);
  if (stage === 'test') {
    const backend = path.join(path.dirname(member.manifest_path), 'backend.ts');
    if (fs.lstatSync(backend, { throwIfNoEntry: false })?.isFile() &&
        fs.readFileSync(backend, 'utf8').includes('}).process?.env?.BIFANG_STAGE')) {
      throw new Error('现有 NSH backend.ts 依赖 Node 进程环境，请将其接入使用 BIFANG_STAGE 编译的原生模块后再构建 test');
    }
  }
  const selection = meta.metadata['bifang-harness'];
  const targets = selectedPackageTargets(selection['nsh-targets'], selection['target-platforms']);
  if (!targets.includes(target) || target === 'tui') throw new Error('未启用或不支持的 NSH 打包目标：' + target);
  const desktop = NSH_TARGET_PLATFORMS.desktop.includes(target);
  if (desktop && target !== NSH_HOST_DESKTOP_PLATFORMS[process.platform]) {
    throw new Error('NSH 桌面打包需要与目标一致的宿主：' + target);
  }
  if (['ios', 'ios-simulator'].includes(target) && process.platform !== 'darwin') {
    throw new Error('NSH iOS 打包需要 macOS 与 Xcode');
  }
  const manifest = path.join(root, 'package.json');
  const scripts = fs.lstatSync(manifest, { throwIfNoEntry: false })?.isFile()
    ? JSON.parse(fs.readFileSync(manifest, 'utf8')).scripts : null;
  const script = 'package:' + target;
  const about = plan.steps.some(step => step.id === 'nsh.about');
  const manifestPath = path.relative(root, member.manifest_path).split(path.sep).join('/');
  const route = { cwd: root, target, buildOutputEnv: 'BIFANG_BUILD_OUTPUT',
    cargo: { manifestPath, buildDirectory: path.posix.dirname(manifestPath) },
    ...(about ? { notesInputs: { 'zh-CN': 'HARNESS_RELEASE_NOTES_ZH_PATH', 'en-US': 'HARNESS_RELEASE_NOTES_EN_PATH' } } : {}) };
  if (typeof scripts?.[script] === 'string' && scripts[script].trim()) {
    return { ...route, cargo: { ...route.cargo, buildDirectory: '.' }, command: 'pnpm', args: ['run', script] };
  }
  const selectors = desktop ? [target] : [];
  return { ...route, command: process.execPath, args: [installedChecker(root), ...selectors, '--', 'package',
    '--target', target, '--app-version', version, '--out', '{buildOutput}'] };
}

const fileFormats = {
  android: /\.(?:apk|aab)$/iu,
  ios: /\.ipa$/iu,
  macos: /\.(?:dmg|pkg|zip|tar\.gz)$/iu,
  windows: /\.(?:zip|exe|msi|msix)$/iu,
  linux: /\.(?:tar\.gz|appimage|flatpak|deb|rpm)$/iu,
};

export function collectArtifacts({ route, buildOutput }) {
  if (!buildOutput || !fs.lstatSync(buildOutput, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('NSH 打包需要 Harness 本次创建的输出目录');
  }
  const hasWebEntry = directory => fs.lstatSync(path.join(directory, 'index.html'), { throwIfNoEntry: false })?.isFile();
  if (route.target === 'web' && hasWebEntry(buildOutput)) return [buildOutput];
  const artifacts = fs.readdirSync(buildOutput, { withFileTypes: true }).filter(entry => {
    if (entry.isFile()) return fileFormats[route.target]?.test(entry.name);
    if (!entry.isDirectory()) return false;
    if (route.target === 'web') return hasWebEntry(path.join(buildOutput, entry.name));
    return ['macos', 'ios', 'ios-simulator'].includes(route.target) && entry.name.endsWith('.app');
  }).map(entry => path.join(buildOutput, entry.name)).sort();
  if (!artifacts.length) throw new Error('本次 NSH 构建未生成 ' + route.target + ' 的可交付制品');
  return artifacts;
}
