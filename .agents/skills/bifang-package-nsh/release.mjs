import fs from 'node:fs';
import path from 'node:path';
import {
  readNshCargoMetadata, assertNshCargoRuntime, NSH_HOST_DESKTOP_PLATFORMS, NSH_TARGET_PLATFORMS,
  equalPath, keyPath, statements, stringValue, validateNshPlatforms,
} from '../desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

export function packageTargets({ root }) {
  const file = path.join(root, 'Cargo.toml');
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error('NSH 项目缺少普通 Cargo.toml');
  const values = new Map();
  let section;
  for (const statement of statements(fs.readFileSync(file, 'utf8'))) {
    if (statement.startsWith('[')) {
      section = keyPath(statement.slice(1, -1));
      continue;
    }
    if (!equalPath(section, ['workspace', 'metadata', 'agent-first-harness'])) continue;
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
  return targets.flatMap(target => {
    if (target === 'tui') return ['tui'];
    return NSH_TARGET_PLATFORMS[target].filter(platform => platforms.includes(platform))
      .flatMap(platform => platform === 'ios' ? ['ios', 'ios-simulator'] : [platform]);
  });
}

export function ship({ root, target, version, plan, stage = 'release' }) {
  const meta = readNshCargoMetadata(root);
  assertNshCargoRuntime(root, meta);
  const selection = meta.metadata['agent-first-harness'];
  const host = NSH_HOST_DESKTOP_PLATFORMS[process.platform];
  if (!selection['nsh-targets'].includes('desktop') || target !== host || !selection['target-platforms'].includes(target)) {
    throw new Error('NSH 发布入口当前接入已选的原生 desktop 目标');
  }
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
  const prefix = stage === 'beta' ? 'nsh-beta-' : 'nsh-';
  const release = installed === central ? path.join(path.dirname(root), 'release', member.id) : path.join(root, 'release');
  const output = path.join(release, prefix + version + '-' + target);
  const about = plan.steps.some(step => step.id === 'nsh.about');
  return { command: process.execPath, args: [installed, target, '--', 'package', '--target', target,
    '--app-version', version, '--out', output], cwd: root, target, output, artifact: output,
    ...(about ? { notesInputs: { 'zh-CN': 'HARNESS_RELEASE_NOTES_ZH_PATH', 'en-US': 'HARNESS_RELEASE_NOTES_EN_PATH' } } : {}) };
}
