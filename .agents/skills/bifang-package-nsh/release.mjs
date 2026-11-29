import fs from 'node:fs';
import path from 'node:path';
import { readNshCargoMetadata, assertNshCargoRuntime, NSH_HOST_DESKTOP_PLATFORMS } from '../desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

export function ship({ root, target, version, plan, stage = 'release' }) {
  const meta = readNshCargoMetadata(root);
  assertNshCargoRuntime(root, meta);
  const selection = meta.metadata['agent-first-harness'];
  const host = NSH_HOST_DESKTOP_PLATFORMS[process.platform];
  if (!selection['nsh-targets'].includes('desktop') || target !== host || !selection['target-platforms'].includes(target)) {
    throw new Error('NSH 发布入口当前接入已选的原生 desktop 目标');
  }
  const installed = [
    '.harness/bifang/skills/desktop-add-nsh-adapter/assets/runtime/check_nsh_toolchain.mjs',
    '.agents/skills/desktop-add-nsh-adapter/scripts/check_nsh_toolchain.mjs',
  ].find(file => fs.lstatSync(path.join(root, file), { throwIfNoEntry: false })?.isFile());
  if (!installed) throw new Error('项目缺少 NSH 受管运行入口');
  const prefix = stage === 'beta' ? 'nsh-beta-' : 'nsh-';
  const output = path.join(root, 'release', prefix + version + '-' + target);
  const about = plan.steps.some(step => step.id === 'nsh.about');
  return { command: process.execPath, args: [installed, target, '--', 'package', '--target', target,
    '--app-version', version, '--out', output], cwd: root, target, output, artifact: output,
    ...(about ? { notesInputs: { 'zh-CN': 'HARNESS_RELEASE_NOTES_ZH_PATH', 'en-US': 'HARNESS_RELEASE_NOTES_EN_PATH' } } : {}) };
}
