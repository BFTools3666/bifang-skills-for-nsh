export { patchFramework } from './try-patches.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  readNshCargoMetadata, assertNshCargoRuntime, checkNshCli, NSH_HOST_DESKTOP_PLATFORMS, NSH_TARGET_PLATFORMS,
  equalPath, keyPath, nshCargoManifest, statements, stringValue, validateNshPlatforms,
} from '../desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';
import {
  findNshWorkspaceMember, normalizeNshWorkspaceInputs,
} from '../desktop-add-nsh-adapter/assets/runtime/nsh_workspace_inputs.mjs';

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

function installedChecker(root, member) {
  const checker = 'bifang/skills/desktop-add-nsh-adapter/assets/runtime/check_nsh_toolchain.mjs';
  const central = typeof member?.id === 'string' && /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/u.test(member.id) &&
    path.posix.join('..', '.harness', 'projects', member.id, checker);
  const installed = [
    ...(central ? [central] : []),
    '.harness/' + checker,
    '.agents/skills/desktop-add-nsh-adapter/scripts/check_nsh_toolchain.mjs',
  ].find(file => fs.lstatSync(path.join(root, file), { throwIfNoEntry: false })?.isFile());
  if (!installed) throw new Error('项目缺少 NSH 受管运行入口');
  return installed;
}

export function ship({ root, target, version, plan, stage, source, workspaceRoot }, { run = spawnSync } = {}) {
  const workspace = findNshWorkspaceMember(root);
  if (workspaceRoot && !workspace) {
    throw new Error(`NSH 打包（${path.basename(root)} / ${target}）的源码 Workspace 缺少有效成员清单 ${path.join(workspaceRoot, 'workspace.json')}`);
  }
  const meta = readNshCargoMetadata(root);
  const member = assertNshCargoRuntime(root, meta);
  if (stage === 'test' || stage === 'release') {
    const backend = path.join(path.dirname(member.manifest_path), 'backend.ts');
    if (fs.lstatSync(backend, { throwIfNoEntry: false })?.isFile()) {
      const binding = fs.readFileSync(backend, 'utf8');
      if (binding.includes('}).process?.env?.BIFANG_STAGE') && /\breturn\s+['"]dev['"]\s*;/u.test(binding)) {
        throw new Error(`现有 NSH backend.ts 依赖 Node 进程环境，缺失阶段时会回退到 dev。请接入使用 BIFANG_STAGE 编译的原生模块后再构建 ${stage}`);
      }
    }
  }
  const selection = meta.metadata['bifang-harness'];
  const extraInputs = selection['workspace-inputs'];
  if (!workspace && extraInputs !== undefined) throw new Error('NSH 的 workspace-inputs 仅适用于 Monorepo 成员');
  const workspaceInputs = workspace && normalizeNshWorkspaceInputs([
    'workspace.json', ...normalizeNshWorkspaceInputs(extraInputs === undefined ? [] : extraInputs),
  ]);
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
  const packageJson = fs.lstatSync(manifest, { throwIfNoEntry: false })?.isFile()
    ? JSON.parse(fs.readFileSync(manifest, 'utf8')) : null;
  const script = 'package:' + target;
  const about = plan.steps.some(step => step.id === 'nsh.about');
  const manifestPath = path.relative(root, member.manifest_path).split(path.sep).join('/');
  const route = { cwd: root, target, buildOutputEnv: 'BIFANG_BUILD_OUTPUT',
    cargo: { manifestPath, buildDirectory: path.posix.dirname(manifestPath) },
    ...(workspaceInputs ? { workspaceInputs } : {}),
    ...(about ? { notesInputs: { 'zh-CN': 'HARNESS_RELEASE_NOTES_ZH_PATH', 'en-US': 'HARNESS_RELEASE_NOTES_EN_PATH' } } : {}) };
  const packageScript = packageJson?.scripts?.[script];
  if (typeof packageScript === 'string' && packageScript.trim()) {
    checkNshCli(root, { run });
    const hasDependencies = ['dependencies', 'devDependencies', 'optionalDependencies']
      .some(key => Object.keys(packageJson[key] ?? {}).length > 0);
    const prepare = source === 'commit' && hasDependencies
      ? { command: 'pnpm', args: ['install', '--frozen-lockfile'] } : undefined;
    return { ...route, cargo: { ...route.cargo, buildDirectory: '.' }, command: 'pnpm', args: ['run', script],
      ...(prepare ? { prepare } : {}) };
  }
  const selectors = desktop ? [target] : [];
  return { ...route, command: process.execPath, args: [installedChecker(root, workspace?.member), ...selectors, '--', 'package',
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

export function verifyArtifacts({ route, artifacts }, { platform = process.platform, run = spawnSync } = {}) {
  if (route.target === 'web') return { status: 'skipped', signing: { status: 'not-applicable' } };
  const signatureEvidence = artifacts.map(file => {
    const artifact = path.basename(file);
    const unrecorded = { artifact, status: 'unrecorded' };
    if (platform !== 'darwin' || route.target !== 'macos' || !artifact.endsWith('.app')) return unrecorded;
    const options = { encoding: 'utf8', timeout: 60_000, env: { ...process.env, LC_ALL: 'C' } };
    const details = run('/usr/bin/codesign', ['--display', '--verbose=4', file], options);
    if (details.error?.code === 'ENOENT') return unrecorded;
    if (details.status !== 0) {
      if (/code object is not signed at all/u.test(details.stderr ?? '')) return { artifact, status: 'unsigned', kind: 'unsigned' };
      throw new Error('无法读取 macOS 最终制品的签名 ' + artifact + '。' + (details.error?.message ?? details.stderr?.trim() ?? ''));
    }
    const description = details.stderr ?? '';
    const adHoc = /^Signature=adhoc$/mu.test(description);
    // NSH leaves the linker's signature on the executable of an unsigned .app.
    // Verify its code pages only when the bundle has no signature or resource seal.
    const linkerOnly = adHoc && /^CodeDirectory .*\(adhoc,linker-signed\) /mu.test(description) &&
      /^Info\.plist=not bound$/mu.test(description) && /^Sealed Resources=none$/mu.test(description) &&
      !fs.lstatSync(path.join(file, 'Contents', '_CodeSignature'), { throwIfNoEntry: false });
    const checked = run('/usr/bin/codesign',
      ['--verify', '--deep', '--strict', ...(linkerOnly ? ['--ignore-resources'] : []), file], options);
    if (checked.status !== 0) throw new Error('macOS 最终制品签名校验失败 ' + artifact + '。' +
      (checked.error?.message ?? checked.stderr?.trim() ?? ''));
    if (linkerOnly) return { artifact, status: 'unsigned', kind: 'unsigned' };
    const authority = /^Authority=(.+)$/mu.exec(description)?.[1];
    const kind = adHoc ? 'ad-hoc' : authority ? 'identity' : 'unspecified';
    return { artifact, status: 'passed', kind, ...(authority ? { authority } : {}) };
  });
  const checked = signatureEvidence.some(item => item.status === 'passed');
  const complete = checked && signatureEvidence.every(item => item.status === 'passed');
  const unsigned = signatureEvidence.length > 0 && signatureEvidence.every(item => item.status === 'unsigned');
  return {
    status: checked ? 'passed' : 'unrecorded',
    signing: { status: complete ? 'passed' : unsigned ? 'unsigned' : 'unrecorded', artifacts: signatureEvidence },
  };
}
