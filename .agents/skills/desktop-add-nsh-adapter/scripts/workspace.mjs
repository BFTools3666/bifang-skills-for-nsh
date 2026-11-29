import fs from 'node:fs';
import path from 'node:path';
import { addNshAdapter } from './add_nsh_adapter.mjs';
import { optionsFromPlan } from './nsh_selection.mjs';
import { NSH_TARGETS, assertNshCargoRuntime, readNshCargoMetadata, readNshMixedConfig } from './nsh_runtime_policy.mjs';

const managedRuntime = '.harness/bifang/skills/desktop-add-nsh-adapter/assets/runtime';

export function initialize({ root, identity, options, plan }) {
  const { adapterOptions, ...facts } = identity;
  for (const key of Object.keys(options)) {
    if (!['sidebarMode', 'logo', 'brandSupportRoot'].includes(key)) throw new Error('未知 NSH 初始化参数：' + key);
  }
  const result = addNshAdapter(root, optionsFromPlan({ ...facts, ...options }, plan), { managedRuntime });
  return { targets: result.nshTargets, corePreserved: result.corePreserved };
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
  return { status: 'structure-verified', member: member.name, targets: selected, platforms: facts['target-platforms'] };
}
